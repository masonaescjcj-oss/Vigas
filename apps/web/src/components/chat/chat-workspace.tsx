'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { formatUsd } from '@vigas/core';
import { useAdminHint } from '@/lib/client/admin-fetch';
import { useSignedInHint } from '@/lib/client/session';
import { getSupabase } from '@/lib/client/supabase';
import { getStoredSessionSnapshot } from '@/lib/client/supabase-config';
import { SignalRings } from '../obsidian-viz';
import { Icon, LogoMark, OrgMark } from '../ui';
import { ChatMarkdown } from './markdown-body';

interface ChatModelOption {
  id: string;
  name: string;
  org: string;
  badgeEn: string;
  badgeFa: string;
  descEn: string;
  descFa: string;
  free?: boolean;
}

const CHAT_MODELS: readonly ChatModelOption[] = [
  {
    id: 'google/gemini-4-hydrogen:free',
    name: 'Gemini 4 Hydrogen',
    org: 'Google',
    badgeEn: 'FREE',
    badgeFa: 'رایگان',
    descEn: '1M context · Fast & free for everyone',
    descFa: 'کانتکست ۱M · سریع و کاملاً رایگان',
    free: true,
  },
  {
    id: 'google/gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen Pro',
    org: 'Google',
    badgeEn: '$5 CREDIT',
    badgeFa: 'اعتبار ۵$',
    descEn: 'Priority pool · Uses welcome credit',
    descFa: 'مسیر اختصاصی · با اعتبار هدیه ۵ دلار',
  },
  {
    id: 'google/gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    org: 'Google',
    badgeEn: 'REASONING',
    badgeFa: 'استدلال',
    descEn: 'Deep reasoning & complex synthesis',
    descFa: 'استدلال عمیق و تحلیل پیچیده',
  },
  {
    id: 'anthropic/claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    org: 'Anthropic',
    badgeEn: 'CODING',
    badgeFa: 'کدنویسی',
    descEn: 'Top coding & architecture precision',
    descFa: 'بهترین دقت در کدنویسی و معماری',
  },
  {
    id: 'google/gemini-4-neon',
    name: 'Gemini 4 Neon',
    org: 'Google',
    badgeEn: 'FAST',
    badgeFa: 'فوق‌سریع',
    descEn: 'Ultra-low-latency replies',
    descFa: 'پاسخ‌دهی با کمترین تأخیر',
  },
  {
    id: 'google/gemini-4-argon',
    name: 'Gemini 4 Argon',
    org: 'Google',
    badgeEn: 'PRO',
    badgeFa: 'حرفه‌ای',
    descEn: 'High-accuracy general & analysis',
    descFa: 'دقت بالا برای پژوهش و تحلیل',
  },
];

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  costMicros?: number;
  followUps?: string[];
  error?: boolean;
  createdAt: number;
}

interface ChatThread {
  id: string;
  title: string;
  model: string;
  updatedAt: number;
  messages: ChatMsg[];
}

const STORAGE_KEY = 'vigas_web_chat_threads_v1';
const MODEL_STORAGE_KEY = 'vigas_web_chat_model_v1';
const MAX_THREADS = 30;

const STARTERS_FA = [
  { glyph: '</>', title: 'کدنویسی', desc: 'یک اندپوینت امن Express با محدودیت نرخ بنویس', prompt: 'یک middleware امن برای rate-limit در Express با TypeScript برای هر کلید API بنویس.' },
  { glyph: '⌁', title: 'دیباگ سریع', desc: 'چرا درخواست‌های هم‌زمان در Next.js کند می‌شوند؟', prompt: 'چطور گلوگاه‌های waterfall در Next.js App Router را پیدا و برطرف کنیم؟' },
  { glyph: '?', title: 'مقایسه و تحلیل', desc: 'تفاوت RAG و Fine-tuning برای محصول واقعی', prompt: 'تفاوت عملی RAG و Fine-tuning چیست و برای یک دستیار فارسی کدام بهتر است؟' },
  { glyph: '◧', title: 'طراحی UI', desc: 'کارت قیمت‌گذاری مدرن با React و CSS بساز', prompt: 'یک کامپوننت کارت قیمت‌گذاری مدرن و واکنش‌گرا با React و CSS تمیز بنویس.' },
] as const;

const STARTERS_EN = [
  { glyph: '</>', title: 'Code', desc: 'Write a per-key rate-limit middleware', prompt: 'Write a clean TypeScript Express rate-limit middleware per Vigas API key.' },
  { glyph: '⌁', title: 'Debug', desc: 'Fix slow async waterfalls in Next.js', prompt: 'How do I diagnose and remove client-side request waterfalls in Next.js App Router?' },
  { glyph: '?', title: 'Explain', desc: 'RAG vs fine-tuning for production apps', prompt: 'Compare RAG vs fine-tuning for production assistants and when to choose each.' },
  { glyph: '◧', title: 'Build UI', desc: 'Responsive pricing card in React + CSS', prompt: 'Create a sleek responsive pricing card component in React with clean CSS.' },
] as const;

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadThreads(): ChatThread[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_THREADS) as ChatThread[];
  } catch {
    return [];
  }
}

function saveThreads(threads: ChatThread[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(threads.slice(0, MAX_THREADS)));
  } catch {
    // Ignore quota errors
  }
}

export function ChatWorkspace({ lang = 'en' }: { lang?: 'en' | 'fa' }) {
  const isFa = lang === 'fa';
  const signedIn = useSignedInHint();
  const isAdmin = useAdminHint();

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(CHAT_MODELS[0]!.id);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const [balanceMicros, setBalanceMicros] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  // Hydrate saved threads & preferred model on client mount (post-SSR to avoid hydration mismatch)
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const saved = loadThreads();
    if (saved.length > 0) {
      setThreads(saved);
    }
    try {
      const m = window.localStorage.getItem(MODEL_STORAGE_KEY);
      if (m && CHAT_MODELS.some((x) => x.id === m)) setSelectedModel(m);
    } catch {
      // Ignore
    }
    const qModel = new URLSearchParams(window.location.search).get('model');
    if (qModel && CHAT_MODELS.some((x) => x.id === qModel)) {
      setSelectedModel(qModel);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Fetch live wallet balance silently in background when signed in
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const loadBalance = async () => {
      try {
        const snap = getStoredSessionSnapshot();
        let token = snap?.accessToken ?? null;
        if (!token) {
          const { data } = await getSupabase().auth.getSession();
          token = data.session?.access_token ?? null;
        }
        const res = await fetch('/api/app/welcome-wallet', {
          method: 'GET',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          cache: 'no-store',
        });
        if (!res.ok || !live) return;
        const body = (await res.json()) as { balanceMicros?: number };
        if (live && typeof body.balanceMicros === 'number') {
          setBalanceMicros(body.balanceMicros);
        }
      } catch {
        // Silent background balance fetch
      }
    };
    void loadBalance();
    return () => {
      live = false;
    };
  }, [signedIn]);

  // Close model dropdown on outside click
  useEffect(() => {
    if (!modelMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setModelMenuOpen(false);
    };
    window.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [modelMenuOpen]);

  const activeThread = useMemo(() => threads.find((t) => t.id === activeId) ?? null, [threads, activeId]);
  const messages = useMemo(() => activeThread?.messages ?? [], [activeThread]);
  const currentModel = useMemo(
    () => CHAT_MODELS.find((m) => m.id === selectedModel) ?? CHAT_MODELS[0]!,
    [selectedModel],
  );

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  // Auto-size textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  const selectModel = (id: string) => {
    setSelectedModel(id);
    setModelMenuOpen(false);
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      // Ignore
    }
  };

  const startNewChat = () => {
    abortRef.current?.abort();
    setSending(false);
    setActiveId(null);
    setAuthPrompt(false);
    setDrawerOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 40);
  };

  const deleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveThreads(next);
      return next;
    });
    if (activeId === id) setActiveId(null);
  };

  const resolveBearerToken = async (): Promise<string | null> => {
    const snap = getStoredSessionSnapshot();
    if (snap?.accessToken) return snap.accessToken;
    try {
      const { data } = await getSupabase().auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  };

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || sending) return;

      if (!signedIn) {
        setAuthPrompt(true);
        return;
      }

      setAuthPrompt(false);
      setInput('');
      setSending(true);

      const userMsg: ChatMsg = {
        id: uid(),
        role: 'user',
        content: prompt,
        createdAt: Date.now(),
      };

      const targetId = activeId ?? uid();
      const prevMessages = activeThread?.messages ?? [];
      const historyForApi = prevMessages
        .filter((m) => !m.error)
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content }));

      setActiveId(targetId);
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === targetId);
        const title = prompt.length > 46 ? `${prompt.slice(0, 44)}…` : prompt;
        const next = exists
          ? prev.map((t) =>
              t.id === targetId
                ? { ...t, model: selectedModel, updatedAt: Date.now(), messages: [...t.messages, userMsg] }
                : t,
            )
          : [{ id: targetId, title, model: selectedModel, updatedAt: Date.now(), messages: [userMsg] }, ...prev];
        saveThreads(next);
        return next;
      });

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const token = await resolveBearerToken();
        const res = await fetch('/api/app/chat-ask', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            prompt,
            model: selectedModel,
            history: historyForApi,
          }),
          signal: ctrl.signal,
        });

        const data = (await res.json().catch(() => null)) as {
          text?: string;
          follow_ups?: string[];
          model?: string;
          cost_micros?: number;
          balance_micros?: number;
          error?: { message?: string; code?: string } | string;
          message?: string;
        } | null;

        if (res.status === 401) {
          setAuthPrompt(true);
          return;
        }

        if (!res.ok || !data?.text) {
          const errMsg =
            (typeof data?.error === 'object' ? data.error?.message : data?.error) ||
            data?.message ||
            (isFa ? 'خطایی در ارتباط با مدل رخ داد. دوباره تلاش کنید.' : 'Model request failed. Please try again.');
          const assistantErr: ChatMsg = {
            id: uid(),
            role: 'assistant',
            content: errMsg,
            model: selectedModel,
            error: true,
            createdAt: Date.now(),
          };
          setThreads((prev) => {
            const next = prev.map((t) =>
              t.id === targetId ? { ...t, updatedAt: Date.now(), messages: [...t.messages, assistantErr] } : t,
            );
            saveThreads(next);
            return next;
          });
          return;
        }

        if (typeof data.balance_micros === 'number') {
          setBalanceMicros(data.balance_micros);
        }

        const assistantMsg: ChatMsg = {
          id: uid(),
          role: 'assistant',
          content: data.text,
          model: data.model ?? selectedModel,
          costMicros: typeof data.cost_micros === 'number' ? data.cost_micros : 0,
          followUps: Array.isArray(data.follow_ups) ? data.follow_ups : [],
          createdAt: Date.now(),
        };

        setThreads((prev) => {
          const next = prev.map((t) =>
            t.id === targetId ? { ...t, updatedAt: Date.now(), messages: [...t.messages, assistantMsg] } : t,
          );
          saveThreads(next);
          return next;
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const assistantErr: ChatMsg = {
          id: uid(),
          role: 'assistant',
          content: isFa ? 'اتصال به سرور برقرار نشد. لطفاً دوباره امتحان کنید.' : 'Connection interrupted. Please try again.',
          model: selectedModel,
          error: true,
          createdAt: Date.now(),
        };
        setThreads((prev) => {
          const next = prev.map((t) =>
            t.id === targetId ? { ...t, updatedAt: Date.now(), messages: [...t.messages, assistantErr] } : t,
          );
          saveThreads(next);
          return next;
        });
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null;
        setSending(false);
      }
    },
    [activeId, activeThread?.messages, isFa, selectedModel, sending, signedIn],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const onTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendPrompt(input);
    }
  };

  const copyMessage = async (msg: ChatMsg) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const starters = isFa ? STARTERS_FA : STARTERS_EN;

  const sidebarContent = (
    <>
      <div className="vchat-side-top">
        <button type="button" className="btn key" onClick={startNewChat} style={{ width: '100%', minHeight: 42, fontSize: 13.5 }}>
          <Icon name="plus" size={16} />
          {isFa ? 'گفتگوی جدید' : 'New chat'}
        </button>
      </div>

      <div className="vchat-side-list">
        <div className="lbl" style={{ padding: '6px 10px 8px' }}>
          {isFa ? 'تاریخچه گفتگوها' : 'Conversations'}
        </div>
        {threads.length === 0 ? (
          <p style={{ margin: '6px 10px', fontSize: 12.5, color: 'var(--vg-ink3)', lineHeight: 1.6 }}>
            {isFa ? 'هنوز گفتگویی ثبت نشده است. اولین سوال خود را بپرسید.' : 'No conversations yet. Start asking below.'}
          </p>
        ) : (
          threads.map((t) => {
            const on = t.id === activeId;
            return (
              <div key={t.id} className={`vchat-thread${on ? ' on' : ''}`}>
                <button
                  type="button"
                  className="vchat-thread-btn"
                  onClick={() => {
                    setActiveId(t.id);
                    if (CHAT_MODELS.some((m) => m.id === t.model)) setSelectedModel(t.model);
                    setDrawerOpen(false);
                  }}
                >
                  <Icon name="chat" size={14} style={{ color: on ? 'var(--vg-orange-text)' : 'var(--vg-ink3)' }} />
                  <span dir="auto">{t.title}</span>
                </button>
                <button
                  type="button"
                  className="vchat-thread-del"
                  aria-label={isFa ? 'حذف گفتگو' : 'Delete chat'}
                  onClick={() => deleteThread(t.id)}
                >
                  <Icon name="trash" size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="vchat-side-foot">
        {signedIn ? (
          <Link href="/dashboard#credits" className="vchat-wallet-card" onClick={() => setDrawerOpen(false)}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--vg-ink3)' }}>
              <span>{isFa ? 'موجودی کیف‌پول' : 'Wallet balance'}</span>
              <Icon name="wallet" size={14} />
            </div>
            <div className="mn" dir="ltr" style={{ fontSize: 22, fontWeight: 700, marginTop: 4, textAlign: isFa ? 'right' : 'left' }}>
              {balanceMicros !== null ? formatUsd(balanceMicros) : '$5.00'}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--vg-green)', marginTop: 3 }}>
              {isFa ? 'مدل رایگان Hydrogen فعال ✓' : 'Free Hydrogen model active ✓'}
            </div>
          </Link>
        ) : (
          <Link href="/signup?next=/chat" className="vchat-wallet-card" onClick={() => setDrawerOpen(false)}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--vg-ink)' }}>
              {isFa ? '۵ دلار اعتبار هدیه بگیرید' : 'Claim $5.00 welcome credit'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--vg-ink3)', marginTop: 3 }}>
              {isFa ? 'ثبت‌نام سریع با گوگل یا ایمیل ←' : 'Sign up with Google or email →'}
            </div>
          </Link>
        )}

        <div className="vchat-side-links">
          <Link href="/dashboard#keys" onClick={() => setDrawerOpen(false)}>
            <Icon name="key" size={15} />
            <span>{isFa ? 'کلیدهای API' : 'API Keys'}</span>
          </Link>
          <Link href="/models" onClick={() => setDrawerOpen(false)}>
            <Icon name="cpu" size={15} />
            <span>{isFa ? 'مدل‌ها و تعرفه' : 'Models & Pricing'}</span>
          </Link>
          {isAdmin && (
            <Link href="/admin/providers" onClick={() => setDrawerOpen(false)} style={{ color: 'var(--vg-orange-text)' }}>
              <Icon name="shield" size={15} />
              <span>{isFa ? 'پنل ادمین' : 'Admin Panel'}</span>
            </Link>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="vchat-shell">
      {/* Desktop Sidebar */}
      <aside className="vchat-side" aria-label={isFa ? 'تاریخچه گفتگوها' : 'Chat sidebar'}>
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over History Drawer */}
      {drawerOpen && (
        <div
          className="vg-sheet-scrim"
          role="dialog"
          aria-modal="true"
          aria-label={isFa ? 'تاریخچه گفتگوها' : 'Conversations'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="vchat-drawer" dir={isFa ? 'rtl' : 'ltr'}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--vg-line)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <LogoMark size={20} />
                <span>{isFa ? 'گفتگوهای ویگاس' : 'Vigas Chats'}</span>
              </span>
              <button type="button" className="ib boxed" aria-label={isFa ? 'بستن' : 'Close'} onClick={() => setDrawerOpen(false)}>
                <Icon name="x" size={16} />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Conversation Column */}
      <div className="vchat-main">
        {/* Clean single-row chat utility bar */}
        <div className="vchat-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <button
              type="button"
              className="vchat-bar-btn vchat-mob-only"
              onClick={() => setDrawerOpen(true)}
              aria-label={isFa ? 'تاریخچه گفتگوها' : 'Open chat history'}
            >
              <Icon name="menu" size={17} />
            </button>

            <div className="vchat-model-wrap" ref={modelMenuRef}>
              <button
                type="button"
                className="vchat-model-btn"
                aria-expanded={modelMenuOpen}
                onClick={() => setModelMenuOpen((v) => !v)}
              >
                <OrgMark org={currentModel.org} size={22} radius={7} fontSize={11} />
                <span dir="ltr" className="vchat-model-name">
                  {currentModel.name}
                </span>
                <span className={`vchat-badge${currentModel.free ? ' free' : ''}`}>
                  {isFa ? currentModel.badgeFa : currentModel.badgeEn}
                </span>
                <Icon name="chevDown" size={14} style={{ color: 'var(--vg-ink3)' }} />
              </button>

              {modelMenuOpen && (
                <div className="vchat-model-pop" role="listbox" aria-label={isFa ? 'انتخاب مدل' : 'Select model'}>
                  {CHAT_MODELS.map((m) => {
                    const active = m.id === selectedModel;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`vchat-model-opt${active ? ' on' : ''}`}
                        onClick={() => selectModel(m.id)}
                      >
                        <OrgMark org={m.org} size={30} radius={9} fontSize={13} />
                        <span style={{ flex: 1, minWidth: 0, textAlign: 'start' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong dir="ltr" style={{ fontSize: 13.5 }}>
                              {m.name}
                            </strong>
                            <span className={`vchat-badge${m.free ? ' free' : ''}`}>{isFa ? m.badgeFa : m.badgeEn}</span>
                          </span>
                          <span style={{ display: 'block', fontSize: 12, color: 'var(--vg-ink3)', marginTop: 2 }}>
                            {isFa ? m.descFa : m.descEn}
                          </span>
                        </span>
                        {active && <Icon name="check" size={15} style={{ color: 'var(--vg-orange-text)' }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {signedIn && balanceMicros !== null && (
              <Link href="/dashboard#credits" className="vchat-bal-pill mn" dir="ltr">
                <span className="led" style={{ width: 6, height: 6 }} />
                {formatUsd(balanceMicros)}
              </Link>
            )}
            <button type="button" className="vchat-bar-btn" onClick={startNewChat} title={isFa ? 'گفتگوی جدید' : 'New chat'}>
              <Icon name="plus" size={16} />
              <span className="vchat-desk-label">{isFa ? 'جدید' : 'New'}</span>
            </button>
          </div>
        </div>

        {/* Messages or Empty State */}
        <div className="vchat-scroll">
          {messages.length === 0 ? (
            <div className="vchat-empty">
              <div style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
                <SignalRings size={118} />
                <span style={{ position: 'absolute', display: 'grid', placeItems: 'center' }}>
                  <LogoMark size={30} />
                </span>
              </div>
              <h1
                className={isFa ? 'fa-ui' : 'dsp'}
                style={{
                  fontSize: isFa ? 'clamp(28px, 5vw, 40px)' : 'clamp(30px, 4.8vw, 44px)',
                  fontWeight: 800,
                  margin: '18px 0 6px',
                  lineHeight: 1.2,
                }}
              >
                {isFa ? 'امروز چه بسازیم؟' : 'What are we building?'}
              </h1>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--vg-ink3)' }}>
                {isFa
                  ? `${currentModel.name} · ${currentModel.free ? 'رایگان · کانتکست ۱M' : 'با اعتبار هدیه ۵ دلار ویگاس'}`
                  : `${currentModel.name} · ${currentModel.free ? 'Free · 1M context' : 'Powered by your $5 Vigas credit'}`}
              </p>

              <div className="vchat-starters">
                {starters.map((s) => (
                  <button key={s.title} type="button" className="vchat-starter" onClick={() => void sendPrompt(s.prompt)}>
                    <span className="mn" style={{ color: 'var(--vg-orange-text)', fontSize: 14, fontWeight: 600 }}>
                      {s.glyph}
                    </span>
                    <strong style={{ display: 'block', marginTop: 8, fontSize: 14 }}>{s.title}</strong>
                    <span style={{ display: 'block', marginTop: 3, fontSize: 12.5, color: 'var(--vg-ink3)', lineHeight: 1.55 }}>{s.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="vchat-msgs">
              {messages.map((m, idx) => {
                const isUser = m.role === 'user';
                const isLastAssistant = !isUser && idx === messages.length - 1;
                return (
                  <div key={m.id} className={`vchat-row ${isUser ? 'user' : 'bot'}`}>
                    {!isUser && (
                      <span className="vchat-bot-icon" aria-hidden="true">
                        <LogoMark size={17} />
                      </span>
                    )}
                    <div className={`vchat-bubble${isUser ? ' user' : ''}${m.error ? ' err' : ''}`}>
                      {isUser ? (
                        <p dir="auto" style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.75 }}>
                          {m.content}
                        </p>
                      ) : (
                        <>
                          <ChatMarkdown content={m.content} isFa={isFa} />
                          <div className="vchat-msg-foot">
                            {m.model && (
                              <span className="mn" dir="ltr" style={{ fontSize: 11, color: 'var(--vg-ink3)' }}>
                                {CHAT_MODELS.find((x) => x.id === m.model)?.name ?? m.model}
                                {typeof m.costMicros === 'number' && m.costMicros > 0 ? ` · ${formatUsd(m.costMicros, { maxDecimals: 5 })}` : ''}
                              </span>
                            )}
                            <button
                              type="button"
                              className="vchat-mini-act"
                              onClick={() => copyMessage(m)}
                              aria-label={isFa ? 'کپی پاسخ' : 'Copy answer'}
                            >
                              <Icon name={copiedMsgId === m.id ? 'check' : 'copy'} size={13} />
                              <span>{copiedMsgId === m.id ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
                            </button>
                          </div>
                          {isLastAssistant && m.followUps && m.followUps.length > 0 && !sending && (
                            <div className="vchat-followups">
                              {m.followUps.map((f) => (
                                <button key={f} type="button" className="vchat-followup-chip" dir="auto" onClick={() => void sendPrompt(f)}>
                                  {f}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="vchat-row bot">
                  <span className="vchat-bot-icon" aria-hidden="true">
                    <LogoMark size={17} />
                  </span>
                  <div className="vchat-bubble vchat-thinking">
                    <span className="spin" aria-hidden="true" />
                    <span>{isFa ? `در حال پاسخ از ${currentModel.name}…` : `Thinking with ${currentModel.name}…`}</span>
                  </div>
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>

        {/* Inline sign-in prompt if a logged-out user tries to send */}
        {authPrompt && (
          <div className="vchat-auth-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <Icon name="spark" size={18} style={{ color: 'var(--vg-orange-text)', flexShrink: 0 }} />
              <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                <strong style={{ display: 'block', color: 'var(--vg-ink)' }}>
                  {isFa ? 'برای گفتگو وارد حساب ویگاس شوید' : 'Sign in to start chatting on Vigas'}
                </strong>
                <span style={{ color: 'var(--vg-ink2)' }}>
                  {isFa
                    ? 'با ورود سریع، مدل رایگان Gemini 4 Hydrogen و ۵ دلار اعتبار هدیه بلافاصله فعال می‌شود.'
                    : 'Unlock free Gemini 4 Hydrogen plus $5.00 welcome credit across frontier models.'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              <Link href="/signin?next=/chat" className="btn key" style={{ minHeight: 38, padding: '0 16px', fontSize: 13 }}>
                {isFa ? 'ورود / ثبت‌نام' : 'Sign in'}
              </Link>
              <button type="button" className="ib" aria-label={isFa ? 'بستن' : 'Dismiss'} onClick={() => setAuthPrompt(false)}>
                <Icon name="x" size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Sticky Floating Pill Composer */}
        <form className="vchat-composer-wrap" onSubmit={onSubmit}>
          <div className="vchat-composer">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onTextareaKeyDown}
              dir="auto"
              placeholder={isFa ? `پیام به ${currentModel.name}…` : `Message ${currentModel.name}…`}
              aria-label={isFa ? 'متن پیام شما' : 'Your message'}
              className="vchat-input"
            />
            <div className="vchat-composer-foot">
              <span className="mn" style={{ fontSize: 11.5, color: 'var(--vg-ink3)' }}>
                {isFa ? 'Enter برای ارسال · Shift+Enter خط جدید' : 'Enter to send · Shift+Enter new line'}
              </span>
              {sending ? (
                <button
                  type="button"
                  className="vchat-send stop"
                  onClick={() => abortRef.current?.abort()}
                  aria-label={isFa ? 'توقف پاسخ' : 'Stop response'}
                >
                  <Icon name="stop" size={15} />
                </button>
              ) : (
                <button
                  type="submit"
                  className="vchat-send"
                  disabled={!input.trim()}
                  aria-label={isFa ? 'ارسال پیام' : 'Send message'}
                >
                  <Icon name="send" size={16} />
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
