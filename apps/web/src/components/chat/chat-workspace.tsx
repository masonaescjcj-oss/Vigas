'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { formatUsd } from '@vigas/core';
import { useAdminHint } from '@/lib/client/admin-fetch';
import { useSignedInHint } from '@/lib/client/session';
import { getSupabase } from '@/lib/client/supabase';
import { getStoredSessionSnapshot } from '@/lib/client/supabase-config';
import { LanguageSwitch } from '../language-switch';
import { ThemeToggle } from '../theme-toggle';
import { Icon, LogoMark, OrgMark } from '../ui';
import { ChatMarkdown } from './markdown-body';

interface ChatModelOption {
  id: string;
  name: string;
  shortName: string;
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
    shortName: 'Hydrogen',
    org: 'Google',
    badgeEn: 'Free',
    badgeFa: 'رایگان',
    descEn: '1M context · Fast & free for everyone',
    descFa: 'کانتکست ۱M · سریع و کاملاً رایگان',
    free: true,
  },
  {
    id: 'google/gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen Pro',
    shortName: 'Hydrogen Pro',
    org: 'Google',
    badgeEn: '$5 credit',
    badgeFa: 'اعتبار ۵$',
    descEn: 'Priority pool · Uses welcome credit',
    descFa: 'مسیر اختصاصی · با اعتبار هدیه ۵ دلار',
  },
  {
    id: 'google/gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    shortName: 'Carbon',
    org: 'Google',
    badgeEn: 'Reasoning',
    badgeFa: 'استدلال',
    descEn: 'Deep reasoning & complex synthesis',
    descFa: 'استدلال عمیق و تحلیل پیچیده',
  },
  {
    id: 'anthropic/claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    shortName: 'Sonnet 5.5',
    org: 'Anthropic',
    badgeEn: 'Coding',
    badgeFa: 'کدنویسی',
    descEn: 'Top coding & architecture precision',
    descFa: 'بهترین دقت در کدنویسی و معماری',
  },
  {
    id: 'google/gemini-4-neon',
    name: 'Gemini 4 Neon',
    shortName: 'Neon',
    org: 'Google',
    badgeEn: 'Fast',
    badgeFa: 'فوق‌سریع',
    descEn: 'Ultra-low-latency replies',
    descFa: 'پاسخ‌دهی با کمترین تأخیر',
  },
  {
    id: 'google/gemini-4-argon',
    name: 'Gemini 4 Argon',
    shortName: 'Argon',
    org: 'Google',
    badgeEn: 'Pro',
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

const QUICK_PROMPTS_FA = [
  { glyph: '</>', title: 'کدنویسی', prompt: 'یک middleware امن برای rate-limit در Express با TypeScript برای هر کلید API بنویس.' },
  { glyph: '⌁', title: 'دیباگ سریع', prompt: 'چطور گلوگاه‌های waterfall در Next.js App Router را پیدا و برطرف کنیم؟' },
  { glyph: '?', title: 'مقایسه و تحلیل', prompt: 'تفاوت عملی RAG و Fine-tuning چیست و برای یک دستیار فارسی کدام بهتر است؟' },
  { glyph: '◧', title: 'طراحی UI', prompt: 'یک کامپوننت کارت قیمت‌گذاری مدرن و واکنش‌گرا با React و CSS تمیز بنویس.' },
] as const;

const QUICK_PROMPTS_EN = [
  { glyph: '</>', title: 'Write code', prompt: 'Write a clean TypeScript Express rate-limit middleware per Vigas API key.' },
  { glyph: '⌁', title: 'Debug faster', prompt: 'How do I diagnose and remove client-side request waterfalls in Next.js App Router?' },
  { glyph: '?', title: 'Deep compare', prompt: 'Compare RAG vs fine-tuning for production assistants and when to choose each.' },
  { glyph: '◧', title: 'Design UI', prompt: 'Create a sleek responsive pricing card component in React with clean CSS.' },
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

function getGreeting(isFa: boolean, hour: number, firstName: string | null): string {
  if (isFa) {
    const base = hour < 12 ? 'صبح بخیر' : hour < 18 ? 'عصر بخیر' : 'شب بخیر';
    return firstName ? `${base}، ${firstName}` : 'چطور می‌تونم کمکت کنم؟';
  }
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return firstName ? `${base}, ${firstName}` : `${base}`;
}

/** Claude-style minimal asymmetric two-line drawer icon */
function MinimalMenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M2.75 6.25H15.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M2.75 11.75H10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ChatWorkspace({ lang = 'en' }: { lang?: 'en' | 'fa' }) {
  const isFa = lang === 'fa';
  const homeHref = isFa ? '/fa' : '/';
  const signedIn = useSignedInHint();
  const isAdmin = useAdminHint();

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(CHAT_MODELS[0]!.id);
  const [modelMenuOpen, setModelMenuOpen] = useState<'header' | 'composer' | null>(null);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const [balanceMicros, setBalanceMicros] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [userFirstName, setUserFirstName] = useState<string | null>(null);
  const [greetingHour, setGreetingHour] = useState<number>(14);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const headerModelRef = useRef<HTMLDivElement | null>(null);
  const composerModelRef = useRef<HTMLDivElement | null>(null);
  const promptsRef = useRef<HTMLDivElement | null>(null);

  // Lock outer document scroll on /chat so mobile browsers never scroll the top bar out of view
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevOverscroll = html.style.overscrollBehavior;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  // Hydrate saved threads, preferred model, local hour, and display name on client mount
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
    setGreetingHour(new Date().getHours());
    const snap = getStoredSessionSnapshot();
    if (snap) {
      const rawName = snap.name?.trim() || snap.email.split('@')[0] || '';
      const first = rawName.split(/\s+/)[0]?.slice(0, 18) || null;
      if (first) setUserFirstName(first);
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

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (!modelMenuOpen && !promptsOpen) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        modelMenuOpen &&
        !headerModelRef.current?.contains(target) &&
        !composerModelRef.current?.contains(target)
      ) {
        setModelMenuOpen(null);
      }
      if (promptsOpen && !promptsRef.current?.contains(target)) {
        setPromptsOpen(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModelMenuOpen(null);
        setPromptsOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [modelMenuOpen, promptsOpen]);

  const activeThread = useMemo(() => threads.find((t) => t.id === activeId) ?? null, [threads, activeId]);
  const messages = useMemo(() => activeThread?.messages ?? [], [activeThread]);
  const currentModel = useMemo(
    () => CHAT_MODELS.find((m) => m.id === selectedModel) ?? CHAT_MODELS[0]!,
    [selectedModel],
  );
  const activeBalanceMicros = signedIn ? balanceMicros : null;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  const persist = useCallback((next: ChatThread[]) => {
    setThreads(next);
    saveThreads(next);
  }, []);

  const selectModel = useCallback((id: string) => {
    setSelectedModel(id);
    setModelMenuOpen(null);
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      // Ignore
    }
  }, []);

  const startNewChat = useCallback(() => {
    abortRef.current?.abort();
    setSending(false);
    setActiveId(null);
    setAuthPrompt(false);
    setDrawerOpen(false);
    setPromptsOpen(false);
    textareaRef.current?.focus();
  }, []);

  const deleteThread = useCallback(
    (id: string) => {
      const next = threads.filter((t) => t.id !== id);
      persist(next);
      if (activeId === id) setActiveId(null);
    },
    [threads, activeId, persist],
  );

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending) return;

      setInput('');
      setAuthPrompt(false);
      setPromptsOpen(false);

      const userMsg: ChatMsg = {
        id: uid(),
        role: 'user',
        content: text,
        createdAt: Date.now(),
      };

      const threadId = activeId ?? uid();
      const existing = threads.find((t) => t.id === threadId);
      const historyForApi = (existing?.messages ?? [])
        .filter((m) => !m.error)
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      const updatedThread: ChatThread = existing
        ? {
            ...existing,
            model: selectedModel,
            updatedAt: Date.now(),
            messages: [...existing.messages, userMsg],
          }
        : {
            id: threadId,
            title: text.slice(0, 56),
            model: selectedModel,
            updatedAt: Date.now(),
            messages: [userMsg],
          };

      const nextThreads = [updatedThread, ...threads.filter((t) => t.id !== threadId)].slice(0, MAX_THREADS);
      persist(nextThreads);
      setActiveId(threadId);
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const snap = getStoredSessionSnapshot();
        let token = snap?.accessToken ?? null;
        if (!token) {
          try {
            const { data } = await getSupabase().auth.getSession();
            token = data.session?.access_token ?? null;
          } catch {
            // Guest or Postgres cookie session
          }
        }

        const res = await fetch('/api/app/chat-ask', {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            model: selectedModel,
            message: text,
            history: historyForApi,
            mode: 'chat',
          }),
        });

        if (res.status === 401) {
          setAuthPrompt(true);
          const reverted = existing
            ? threads
            : threads.filter((t) => t.id !== threadId);
          persist(reverted);
          if (!existing) setActiveId(null);
          setInput(text);
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          follow_ups?: string[];
          model?: string;
          cost_micros?: number;
          balance_micros?: number;
          error?: string;
        };

        if (!res.ok || !data.text) {
          const errText =
            res.status === 402
              ? isFa
                ? 'اعتبار کیف‌پول برای این مدل کافی نیست. می‌توانید با مدل رایگان Gemini 4 Hydrogen ادامه دهید یا کیف‌پول را شارژ کنید.'
                : 'Insufficient wallet balance for this model. Switch to free Gemini 4 Hydrogen or top up your wallet.'
              : data.error || (isFa ? 'خطا در ارتباط با مدل. دوباره تلاش کنید.' : 'Could not reach the model. Please try again.');

          const errMsg: ChatMsg = {
            id: uid(),
            role: 'assistant',
            content: errText,
            error: true,
            createdAt: Date.now(),
          };
          const withErr: ChatThread = {
            ...updatedThread,
            updatedAt: Date.now(),
            messages: [...updatedThread.messages, errMsg],
          };
          persist([withErr, ...nextThreads.filter((t) => t.id !== threadId)]);
          return;
        }

        if (typeof data.balance_micros === 'number') {
          setBalanceMicros(data.balance_micros);
        }

        const botMsg: ChatMsg = {
          id: uid(),
          role: 'assistant',
          content: data.text,
          model: data.model ?? selectedModel,
          costMicros: data.cost_micros,
          followUps: Array.isArray(data.follow_ups) ? data.follow_ups.slice(0, 3) : undefined,
          createdAt: Date.now(),
        };
        const withBot: ChatThread = {
          ...updatedThread,
          updatedAt: Date.now(),
          messages: [...updatedThread.messages, botMsg],
        };
        persist([withBot, ...nextThreads.filter((t) => t.id !== threadId)]);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        const netMsg: ChatMsg = {
          id: uid(),
          role: 'assistant',
          content: isFa ? 'اتصال به سرور برقرار نشد. لطفاً دوباره امتحان کنید.' : 'Network error while contacting Vigas. Please retry.',
          error: true,
          createdAt: Date.now(),
        };
        const withErr: ChatThread = {
          ...updatedThread,
          updatedAt: Date.now(),
          messages: [...updatedThread.messages, netMsg],
        };
        persist([withErr, ...nextThreads.filter((t) => t.id !== threadId)]);
      } finally {
        setSending(false);
        abortRef.current = null;
      }
    },
    [activeId, isFa, persist, selectedModel, sending, threads],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const onTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(input);
    }
  };

  const copyMessage = (msg: ChatMsg) => {
    navigator.clipboard?.writeText(msg.content).then(() => {
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId((cur) => (cur === msg.id ? null : cur)), 1600);
    });
  };

  const quickPrompts = isFa ? QUICK_PROMPTS_FA : QUICK_PROMPTS_EN;
  const greetingText = getGreeting(isFa, greetingHour, signedIn ? userFirstName : null);

  const renderModelList = (placement: 'down' | 'up') => (
    <div className={`vchat-model-pop${placement === 'up' ? ' up' : ''}`} role="listbox" aria-label={isFa ? 'انتخاب مدل' : 'Select model'}>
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
            <OrgMark org={m.org} size={28} radius={8} fontSize={12} />
            <span style={{ flex: 1, minWidth: 0, textAlign: 'start' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <strong dir="ltr" style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {m.name}
                </strong>
                <span className={`vchat-badge${m.free ? ' free' : ''}`}>{isFa ? m.badgeFa : m.badgeEn}</span>
              </span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--vg-ink3)', marginTop: 1.5 }}>
                {isFa ? m.descFa : m.descEn}
              </span>
            </span>
            {active && <Icon name="check" size={15} style={{ color: 'var(--vg-orange-text)', flexShrink: 0 }} />}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <>
      <div className="vchat-side-head">
        <Link href={homeHref} className="vchat-side-brand" onClick={() => setDrawerOpen(false)}>
          <LogoMark size={20} />
          <span
            className={isFa ? 'fa-ui' : 'sf'}
            dir={isFa ? 'rtl' : 'ltr'}
            style={{ fontSize: isFa ? 18 : 21, fontWeight: isFa ? 800 : undefined, lineHeight: 1 }}
          >
            {isFa ? 'ویگاس' : 'Vigas'}
          </span>
        </Link>
        <button
          type="button"
          className="vchat-ghost-ico"
          aria-label={isFa ? 'بستن سایدبار' : 'Close sidebar'}
          onClick={() => {
            setDrawerOpen(false);
            setSidebarOpen(false);
          }}
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="vchat-side-top">
        <button type="button" className="vchat-new-btn" onClick={startNewChat}>
          <Icon name="plus" size={15} />
          <span>{isFa ? 'گفتگوی جدید' : 'New chat'}</span>
        </button>
      </div>

      <div className="vchat-side-list">
        <div className="lbl" style={{ padding: '6px 10px 8px', opacity: 0.72 }}>
          {isFa ? 'گفتگوهای اخیر' : 'Recents'}
        </div>
        {threads.length === 0 ? (
          <p style={{ margin: '6px 10px', fontSize: 12.5, color: 'var(--vg-ink3)', lineHeight: 1.65 }}>
            {isFa ? 'تاریخچه گفتگوهای شما اینجا ذخیره می‌شود.' : 'Your recent conversations will appear here.'}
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
        <div className="vchat-side-links">
          <Link href={homeHref} onClick={() => setDrawerOpen(false)}>
            <Icon name="arrow" size={14} style={{ transform: isFa ? undefined : 'rotate(180deg)' }} />
            <span>{isFa ? 'صفحه اصلی ویگاس' : 'Back to Vigas'}</span>
          </Link>
          <Link href="/models" onClick={() => setDrawerOpen(false)}>
            <Icon name="cpu" size={14} />
            <span>{isFa ? 'مدل‌ها و تعرفه' : 'Models & Pricing'}</span>
          </Link>
          <Link href="/dashboard#keys" onClick={() => setDrawerOpen(false)}>
            <Icon name="key" size={14} />
            <span>{isFa ? 'کلیدهای API و کیف‌پول' : 'API Keys & Wallet'}</span>
          </Link>
          {isAdmin && (
            <Link href="/admin/providers" onClick={() => setDrawerOpen(false)} style={{ color: 'var(--vg-orange-text)' }}>
              <Icon name="shield" size={14} />
              <span>{isFa ? 'پنل ادمین' : 'Admin Panel'}</span>
            </Link>
          )}
        </div>

        <div className="vchat-side-prefs">
          <ThemeToggle variant="icon" lang={lang} />
          <LanguageSwitch variant="header" lang={lang} />
        </div>
      </div>
    </>
  );

  return (
    <div className="vchat-shell">
      {/* Collapsible Desktop Sidebar */}
      {sidebarOpen && (
        <aside className="vchat-side" aria-label={isFa ? 'تاریخچه گفتگوها' : 'Chat sidebar'}>
          {sidebarContent}
        </aside>
      )}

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
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Claude-Grade Conversation Canvas */}
      <div className="vchat-main">
        {/* Single Minimal Top Bar: Menu + Back + Model Selector + New Chat */}
        <header className="vchat-bar">
          <div className="vchat-bar-side">
            <button
              type="button"
              className={`vchat-ghost-ico${sidebarOpen ? ' vchat-mob-only' : ''}`}
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 860) {
                  setDrawerOpen(true);
                } else {
                  setSidebarOpen((v) => !v);
                }
              }}
              aria-label={isFa ? 'منو و تاریخچه گفتگوها' : 'Toggle sidebar'}
            >
              <MinimalMenuIcon />
            </button>

            <Link href={homeHref} className="vchat-back-btn" aria-label={isFa ? 'بازگشت به سایت' : 'Back to Vigas'}>
              <Icon name="arrow" size={15} style={{ transform: isFa ? undefined : 'rotate(180deg)' }} />
              <span>{isFa ? 'بازگشت' : 'Back'}</span>
            </Link>
          </div>

          <div className="vchat-bar-center" ref={headerModelRef}>
            <button
              type="button"
              className="vchat-model-trigger"
              aria-expanded={modelMenuOpen === 'header'}
              onClick={() => setModelMenuOpen((v) => (v === 'header' ? null : 'header'))}
            >
              <OrgMark org={currentModel.org} size={20} radius={6} fontSize={10} />
              <span dir="ltr" className="vchat-model-name">
                {currentModel.name}
              </span>
              {currentModel.free && <span className="vchat-free-dot" aria-hidden="true" />}
              <Icon name="chevDown" size={13} style={{ color: 'var(--vg-ink3)', flexShrink: 0 }} />
            </button>
            {modelMenuOpen === 'header' && renderModelList('down')}
          </div>

          <div className="vchat-bar-side end">
            <button
              type="button"
              className="vchat-ghost-ico"
              onClick={startNewChat}
              title={isFa ? 'گفتگوی جدید' : 'New chat'}
              aria-label={isFa ? 'گفتگوی جدید' : 'New chat'}
            >
              <Icon name="plus" size={17} />
            </button>
          </div>
        </header>

        {/* Scrollable Messages or Serene Claude-Style Empty State */}
        <div className="vchat-scroll">
          {messages.length === 0 ? (
            <div className="vchat-empty">
              <div className="vchat-emblem" aria-hidden="true">
                <LogoMark size={38} />
              </div>

              <h1 className={`vchat-greeting${isFa ? ' fa-ui' : ' sf'}`}>
                {greetingText}
              </h1>

              {signedIn ? (
                <Link href="/dashboard#credits" className="vchat-plan-pill">
                  <span>{isFa ? 'اعتبار فعال ویگاس' : 'Welcome credit'}</span>
                  <span className="vchat-plan-sep" aria-hidden="true">·</span>
                  <strong className="mn" dir="ltr">
                    {activeBalanceMicros !== null ? formatUsd(activeBalanceMicros) : '$5.00'}
                  </strong>
                </Link>
              ) : (
                <Link href="/signup?next=/chat" className="vchat-plan-pill">
                  <span>{isFa ? 'نسخه رایگان' : 'Free plan'}</span>
                  <span className="vchat-plan-sep" aria-hidden="true">·</span>
                  <strong>{isFa ? 'دریافت ۵ دلار اعتبار' : 'Claim $5 credit'}</strong>
                </Link>
              )}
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
                        <LogoMark size={16} />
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
                    <LogoMark size={16} />
                  </span>
                  <div className="vchat-bubble vchat-thinking">
                    <span className="spin" aria-hidden="true" />
                    <span>{isFa ? `در حال پاسخ از ${currentModel.shortName}…` : `Thinking with ${currentModel.shortName}…`}</span>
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
              <Icon name="spark" size={17} style={{ color: 'var(--vg-orange-text)', flexShrink: 0 }} />
              <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
                <strong style={{ display: 'block', color: 'var(--vg-ink)' }}>
                  {isFa ? 'برای گفتگو وارد حساب ویگاس شوید' : 'Sign in to start chatting on Vigas'}
                </strong>
                <span style={{ color: 'var(--vg-ink2)' }}>
                  {isFa
                    ? 'مدل رایگان Gemini 4 Hydrogen و ۵ دلار اعتبار هدیه بلافاصله فعال می‌شود.'
                    : 'Free Gemini 4 Hydrogen + $5.00 welcome credit unlocked immediately.'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              <Link href="/signin?next=/chat" className="btn key" style={{ minHeight: 36, padding: '0 16px', fontSize: 13 }}>
                {isFa ? 'ورود / ثبت‌نام' : 'Sign in'}
              </Link>
              <button type="button" className="vchat-ghost-ico" aria-label={isFa ? 'بستن' : 'Dismiss'} onClick={() => setAuthPrompt(false)}>
                <Icon name="x" size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Claude-Style Floating Rounded Composer */}
        <form className="vchat-composer-wrap" onSubmit={onSubmit}>
          <div className="vchat-composer">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onTextareaKeyDown}
              dir="auto"
              placeholder={isFa ? 'چت با ویگاس…' : 'Chat with Vigas…'}
              aria-label={isFa ? 'متن پیام شما' : 'Your message'}
              className="vchat-input"
            />
            <div className="vchat-composer-foot">
              <div className="vchat-composer-tools">
                <div className="vchat-pop-anchor" ref={promptsRef}>
                  <button
                    type="button"
                    className={`vchat-plus-btn${promptsOpen ? ' on' : ''}`}
                    aria-expanded={promptsOpen}
                    aria-label={isFa ? 'پیشنهادهای سریع' : 'Quick prompts'}
                    onClick={() => {
                      setPromptsOpen((v) => !v);
                      setModelMenuOpen(null);
                    }}
                  >
                    <Icon name="plus" size={16} />
                  </button>

                  {promptsOpen && (
                    <div className="vchat-prompts-pop">
                      {quickPrompts.map((p) => (
                        <button
                          key={p.title}
                          type="button"
                          className="vchat-prompt-item"
                          onClick={() => void sendPrompt(p.prompt)}
                        >
                          <span className="mn" style={{ color: 'var(--vg-orange-text)', width: 22, textAlign: 'center', fontSize: 12 }}>
                            {p.glyph}
                          </span>
                          <span>{p.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="vchat-pop-anchor" ref={composerModelRef}>
                  <button
                    type="button"
                    className="vchat-comp-model"
                    aria-expanded={modelMenuOpen === 'composer'}
                    onClick={() => {
                      setModelMenuOpen((v) => (v === 'composer' ? null : 'composer'));
                      setPromptsOpen(false);
                    }}
                  >
                    <span dir="ltr" className="vchat-comp-model-name">
                      {currentModel.shortName}
                    </span>
                    <span className="vchat-comp-model-tag">{isFa ? currentModel.badgeFa : currentModel.badgeEn}</span>
                  </button>
                  {modelMenuOpen === 'composer' && renderModelList('up')}
                </div>
              </div>

              {sending ? (
                <button
                  type="button"
                  className="vchat-send stop"
                  onClick={() => abortRef.current?.abort()}
                  aria-label={isFa ? 'توقف پاسخ' : 'Stop response'}
                >
                  <Icon name="stop" size={14} />
                </button>
              ) : (
                <button
                  type="submit"
                  className={`vchat-send${input.trim() ? ' ready' : ''}`}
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
