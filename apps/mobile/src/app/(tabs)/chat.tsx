import { AUTO_MODEL_ID } from '@vigas/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, Share, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyButton } from '@/components/buttons';
import { CircleButton } from '@/components/chrome';
import { AssistantMessage, ModelPicker, UserBubble, modelSlug, type ChatMsg } from '@/components/chat';
import { ChatHistory } from '@/components/chat-history';
import { Icon, StopGlyph, type IconName } from '@/components/icons';
import { PressableScale } from '@/components/pressable';
import { Span, T } from '@/components/text';
import { useI18n } from '@/i18n';
import { reportAnswer } from '@/components/report-sheet';
import { api, errorMessage, isNetworkError, isUnauthorized } from '@/lib/api';
import { useAppConfig } from '@/lib/app-config';
import { loadChatSessions, newSessionId, saveChatSession, type ChatSession } from '@/lib/chat-sessions';
import { fallbackModels } from '@/lib/fallback';
import { greeting, intl, usdFromDollars } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { consumePendingChat, setPendingChat } from '@/lib/pending-chat';
import { useRemote } from '@/lib/remote';
import { useSession } from '@/lib/session';
import { useKeyboardVisible } from '@/lib/use-keyboard';
import { makeStyles, useTheme } from '@/theme';

const STARTERS: { icon: IconName; title: string; prompt: string }[] = [
  {
    icon: 'code',
    title: 'Write code',
    prompt: 'Write an OpenAI SDK client in TypeScript pointing at https://vigas.app/api/v1, with streaming.',
  },
  {
    icon: 'file',
    title: 'Summarize',
    prompt: 'Which model should I use to summarize 10,000 contracts, and what will it cost?',
  },
  {
    icon: 'globe',
    title: 'Explain',
    prompt: 'Explain how model routing and fallback work in an API gateway, in plain words.',
  },
  {
    icon: 'spark',
    title: 'Brainstorm',
    prompt: 'Give me 10 launch ideas for a developer API product.',
  },
];

/** Abort streams that produce nothing for this long (the server gives up on its fallbacks at ~75 s). */
const FIRST_BYTE_MS = 90_000;
/** Tries per message when the request can't reach Vigas at all (DNS, dropped connection). */
const NETWORK_ATTEMPTS = 3;
/** Messages sent as context with each turn: the whole conversation, up to this many recent messages. */
const CONTEXT_MESSAGES = 40;

let seq = 0;
const uid = () => `${Date.now().toString(36)}-${(++seq).toString(36)}`;

export default function ChatScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const { token, user, expire } = useSession();
  const params = useLocalSearchParams<{
    prompt?: string;
    model?: string;
    t?: string;
    fresh?: string;
  }>();
  const config = useAppConfig();
  const { t } = useI18n();
  const defaultModel = config.defaultChatModel || AUTO_MODEL_ID;

  const [model, setModel] = useState<string>(params.model || defaultModel);
  const [draft, setDraft] = useState(params.prompt ?? '');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [usage, setUsage] = useState({ tokens: 0, cost: 0 });
  const [picker, setPicker] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sessionId, setSessionId] = useState(newSessionId);

  // Each account's conversations are saved on the device and listed under History.
  useEffect(() => {
    void loadChatSessions(user?.id ?? null);
  }, [user?.id]);
  useEffect(() => {
    if (messages.length > 0) saveChatSession({ id: sessionId, model, messages });
  }, [messages, model, sessionId]);

  // Links from Home, Ranks and the menu (prompt / model / new chat) apply each time they're followed.
  const [lastNav, setLastNav] = useState(params.t);
  if (params.t !== lastNav) {
    setLastNav(params.t);
    if (params.fresh && !streaming) {
      setMessages([]);
      setUsage({ tokens: 0, cost: 0 });
      setSessionId(newSessionId());
    }
    if (params.model) setModel(params.model);
    if (params.prompt) setDraft(params.prompt);
  }

  const inputRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<ChatMsg>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const atBottom = useRef(true);

  useEffect(() => {
    if (!params.t) return;
    const id = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(id);
  }, [params.t]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const models = useRemote('models', () => api.models(), {
    fallback: fallbackModels,
  });
  const modelInfo = models.data?.items.find((m) => m.id === model);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/');
  };

  const handleAuthError = (e: unknown) => {
    if (isUnauthorized(e)) {
      expire();
      router.push('/sign-in');
    }
  };

  const updateMsg = (id: string, patch: Partial<ChatMsg> | ((m: ChatMsg) => Partial<ChatMsg>)) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)));

  const stream = async (assistantId: string, history: ChatMsg[], targetModel = model) => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStreaming(true);
    let buffer = '';
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let gotFirst = false;
    let timedOut = false;
    let modelSeen = false;
    const firstByte = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, FIRST_BYTE_MS);

    const flush = () => {
      flushTimer = null;
      const chunk = buffer;
      buffer = '';
      if (chunk) updateMsg(assistantId, (m) => ({ content: m.content + chunk }));
    };

    const request = () =>
      api.chat(
        {
          model: targetModel,
          messages: history.slice(-CONTEXT_MESSAGES).map((m) => ({ role: m.role, content: m.content })),
        },
        {
          signal: ctrl.signal,
          onDelta: (d) => {
            if (!gotFirst) {
              gotFirst = true;
              clearTimeout(firstByte);
            }
            buffer += d;
            flushTimer ??= setTimeout(flush, 40);
          },
          onChunk: (c) => {
            if (!modelSeen && c.model) {
              modelSeen = true;
              updateMsg(assistantId, { model: c.model });
            }
          },
        },
      );

    try {
      let res!: Awaited<ReturnType<typeof request>>;
      for (let attempt = 1; ; attempt++) {
        try {
          res = await request();
          break;
        } catch (e) {
          // A dropped connection or a DNS hiccup before anything arrived: nothing was billed or
          // shown, so try again on our own before showing an error.
          if (attempt >= NETWORK_ATTEMPTS || gotFirst || ctrl.signal.aborted || !isNetworkError(e)) throw e;
          await new Promise((r) => setTimeout(r, 1200 * attempt));
          if (ctrl.signal.aborted) throw e;
        }
      }
      if (flushTimer) clearTimeout(flushTimer);
      flush();
      updateMsg(assistantId, (m) => ({
        content: res.content || m.content,
        model: res.model ?? m.model,
        costUsd: res.costUsd,
        status: 'done',
      }));
      setUsage((u) => ({
        tokens: u.tokens + res.promptTokens + res.completionTokens,
        cost: u.cost + (res.costUsd ?? 0),
      }));
    } catch (e) {
      if (flushTimer) clearTimeout(flushTimer);
      flush();
      if (ctrl.signal.aborted && !timedOut) {
        updateMsg(assistantId, { status: 'stopped' });
      } else {
        haptics.error();
        updateMsg(assistantId, {
          status: 'error',
          error: timedOut ? t('No response from the model. Try again.') : errorMessage(e),
        });
        handleAuthError(e);
      }
    } finally {
      clearTimeout(firstByte);
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const sendChat = (text: string, overrideModel?: string) => {
    const targetModel = overrideModel ?? model;
    const user: ChatMsg = {
      id: uid(),
      role: 'user',
      content: text,
      status: 'done',
    };
    const assistant: ChatMsg = {
      id: uid(),
      role: 'assistant',
      content: '',
      status: 'streaming',
      requested: targetModel,
    };
    const history = [...messages.filter((m) => m.role === 'user' || (m.status === 'done' && m.content)), user];
    atBottom.current = true;
    setMessages((prev) => [...prev, user, assistant]);
    void stream(assistant.id, history, targetModel);
  };

  const regenerate = (assistantId: string) => {
    if (streaming) return;
    if (!token) {
      router.push('/sign-in');
      return;
    }
    const idx = messages.findIndex((m) => m.id === assistantId);
    if (idx < 1) return;
    const history = messages.slice(0, idx).filter((m) => m.role === 'user' || (m.status === 'done' && m.content));
    const fresh: ChatMsg = {
      id: uid(),
      role: 'assistant',
      content: '',
      status: 'streaming',
      requested: model,
    };
    haptics.tap();
    setMessages((prev) => [...prev.slice(0, idx), fresh]);
    void stream(fresh.id, history, model);
  };

  // Automatically answer the saved guest prompt right after Sign up / Sign in completes.
  useEffect(() => {
    if (!token) return;
    const pending = consumePendingChat();
    if (!pending) return;
    const id = setTimeout(() => {
      if (pending.model) setModel(pending.model);
      setDraft('');
      sendChat(pending.prompt, pending.model);
    }, 60);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const send = () => {
    const text = draft.trim();
    if (!text || streaming) return;
    if (!token) {
      haptics.tap();
      setPendingChat({ prompt: text, model });
      router.push({ pathname: '/sign-in', params: { mode: 'signup' } });
      return;
    }
    haptics.tap();
    setDraft('');
    sendChat(text);
  };

  const stop = () => {
    haptics.tap();
    abortRef.current?.abort();
  };

  const newConversation = () => {
    if (streaming) abortRef.current?.abort();
    haptics.select();
    setMessages([]);
    setUsage({ tokens: 0, cost: 0 });
    setSessionId(newSessionId());
    setHistoryOpen(false);
  };

  const openSession = (s: ChatSession) => {
    if (streaming) abortRef.current?.abort();
    setHistoryOpen(false);
    if (s.id === sessionId) return;
    atBottom.current = true;
    setSessionId(s.id);
    setMessages(s.messages);
    setModel(s.model);
    setUsage({ tokens: 0, cost: s.messages.reduce((n, m) => n + (m.costUsd ?? 0), 0) });
  };

  const modelLabel = modelInfo?.name ?? modelSlug(model);
  const firstAsk = messages.find((m) => m.role === 'user')?.content.trim() ?? '';
  const title = firstAsk.length > 28 ? `${firstAsk.slice(0, 27)}…` : firstAsk;
  const meta = usage.tokens > 0 ? t('{n} tok · {cost}', { n: intl(usage.tokens), cost: usdFromDollars(usage.cost) }) : t('pay per token');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <CircleButton icon="back" size={44} iconSize={20} accessibilityLabel={t('Back')} onPress={goBack} />
        <View style={styles.headerMid}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Model {name}. Change model', { name: modelLabel })}
            onPress={() => setPicker(true)}
            hitSlop={6}
            style={({ pressed }) => [styles.modelBtn, pressed && styles.pressed]}
          >
            <View style={styles.liveDot} />
            <T f="monoMedium" size={13} numberOfLines={1} style={styles.shrink}>
              {modelLabel}
            </T>
            <Icon name="chevronDown" size={14} color={colors.ink2} />
          </Pressable>
          {messages.length > 0 ? (
            <T f="mono" size={11} color={colors.ink3} numberOfLines={1} style={styles.meta}>
              {title ? `${title} · ` : ''}
              {meta}
            </T>
          ) : null}
        </View>
        <View style={styles.headerEnd}>
          <CircleButton icon="history" size={44} iconSize={20} accessibilityLabel={t('Chats')} onPress={() => setHistoryOpen(true)} />
          <CircleButton icon="plus" size={44} iconSize={20} accessibilityLabel={t('New chat')} onPress={newConversation} />
        </View>
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          style={styles.flex}
          contentContainerStyle={[styles.thread, messages.length === 0 && styles.grow]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={() => {
            if (atBottom.current) listRef.current?.scrollToEnd({ animated: false });
          }}
          onScroll={(e) => {
            const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
            atBottom.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
          }}
          scrollEventThrottle={64}
          onContentSizeChange={() => {
            if (atBottom.current) listRef.current?.scrollToEnd({ animated: !streaming });
          }}
          ListEmptyComponent={
            <ChatEmpty
              signedIn={!!token}
              onPick={(p) => {
                setDraft(p);
                inputRef.current?.focus();
              }}
            />
          }
          renderItem={({ item }) =>
            item.role === 'user' ? (
              <UserBubble text={item.content} />
            ) : (
              <AssistantMessage
                msg={item}
                canAct={!streaming}
                costLabel={item.costUsd !== null && item.costUsd !== undefined ? usdFromDollars(item.costUsd) : null}
                onShare={() => void Share.share({ message: item.content }).catch(() => undefined)}
                onRegenerate={() => regenerate(item.id)}
                onSwitchModel={() => setPicker(true)}
                onReport={() => {
                  const at = messages.findIndex((m) => m.id === item.id);
                  const prompt = messages
                    .slice(0, at)
                    .reverse()
                    .find((m) => m.role === 'user')?.content;
                  reportAnswer({ answer: item.content, prompt, model: item.model ?? item.requested });
                }}
              />
            )
          }
        />

        <View style={[styles.composerWrap, { paddingBottom: keyboard ? 8 : insets.bottom + 10 }]}>
          <View style={styles.composer}>
            <TextInput
              ref={inputRef}
              value={draft}
              onChangeText={setDraft}
              placeholder={messages.length ? t('Reply to Vigas…') : t('How can I help you today?')}
              placeholderTextColor={colors.ink3}
              accessibilityLabel={t('Message')}
              multiline
              maxLength={8000}
              selectionColor={colors.orange}
              cursorColor={colors.orange}
              style={styles.input}
            />
            <View style={styles.composerBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Model {name}. Change model', { name: modelLabel })}
                onPress={() => setPicker(true)}
                style={({ pressed }) => [styles.composerChip, pressed && styles.pressed]}
              >
                <Icon name="stack" size={14} color={colors.ink2} />
                <T f="mono" size={12} color={colors.ink2} numberOfLines={1} style={styles.shrink}>
                  {modelSlug(model)}
                </T>
              </Pressable>
              <View style={styles.flex} />
              {streaming ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t('Stop generating')} onPress={stop} style={styles.stop}>
                  <StopGlyph color={colors.ink} />
                </Pressable>
              ) : (
                <KeyButton
                  round
                  height={40}
                  accessibilityLabel={t('Send')}
                  icon={<Icon name="arrowUp" size={19} color={colors.onOrange} />}
                  disabled={!draft.trim() || streaming}
                  onPress={send}
                  haptic={false}
                />
              )}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      <ChatHistory
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        activeId={sessionId}
        onOpen={openSession}
        onNew={newConversation}
      />

      <ModelPicker
        visible={picker}
        onClose={() => setPicker(false)}
        models={models.data?.items ?? []}
        value={model}
        onPick={(id) => {
          setModel(id);
          setPicker(false);
        }}
      />
    </View>
  );
}

function ChatEmpty({ signedIn, onPick }: { signedIn: boolean; onPick: (prompt: string) => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const hello = t('{greeting},', { greeting: greeting().replace(/\.$/, '') });
  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.empty}>
      <View style={styles.hello}>
        <View style={styles.sunMark}>
          <Icon name="spark" size={22} color={colors.orange} />
        </View>
        <T f="serif" size={40} lh={1.05} align="center" accessibilityRole="header">
          {hello}
          {'\n'}
          <Span f="serifItalic" color={colors.sand}>
            {t('what’s on your mind?')}
          </Span>
        </T>
        <T size={14} lh={1.45} color={colors.ink2} align="center">
          {signedIn
            ? t('Every model, one balance. You pay only for the tokens you use.')
            : t('Sign in when you send your first message. New accounts get welcome credit.')}
        </T>
      </View>
      <View style={styles.grid}>
        {STARTERS.map((s) => (
          <PressableScale
            key={s.title}
            accessibilityLabel={`${t(s.title)}: ${t(s.prompt)}`}
            onPress={() => onPick(t(s.prompt))}
            style={styles.starter}
            haptic="select"
          >
            <Icon name={s.icon} size={18} color={colors.orange} />
            <T f="sansSemi" size={14}>
              {t(s.title)}
            </T>
            <T size={12} lh={1.35} color={colors.ink3} numberOfLines={2}>
              {t(s.prompt)}
            </T>
          </PressableScale>
        ))}
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  grow: { flexGrow: 1 },
  pressed: { opacity: 0.7 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  headerMid: { flex: 1, minWidth: 0, alignItems: 'center', gap: 3 },
  headerEnd: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    maxWidth: '100%',
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: colors.raised,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  meta: { maxWidth: '100%' },
  thread: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 12, gap: 20 },
  composerWrap: {
    paddingTop: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.bg,
  },
  composer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
    borderRadius: 24,
    paddingTop: 6,
    paddingHorizontal: 8,
    paddingBottom: 8,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  input: {
    outlineWidth: 0,
    minHeight: 44,
    maxHeight: 160,
    color: colors.ink,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 6,
    textAlignVertical: 'top',
  },
  composerBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  composerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '70%',
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  stop: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.strong,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  empty: { flex: 1, justifyContent: 'center', gap: 26, paddingVertical: 12 },
  hello: { alignItems: 'center', gap: 12, paddingHorizontal: 8 },
  sunMark: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  starter: {
    width: '48%',
    flexGrow: 1,
    gap: 6,
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
}));
