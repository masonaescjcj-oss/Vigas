'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Headphones,
  ListChecks,
  Loader2,
  Moon,
  Package,
  Plus,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  User,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import type { ShopFigmaTaskDef, ShopQuestDef } from '@vigas/db';
import './vigas-store.css';
import { Checkout, OrderRow, RedeemGiftModal, TxnList } from './shop-checkout';
import {
  formatMoney,
  formatNum,
  ShopStoreProvider,
  STORE_CATS,
  TOPUP_PRESETS,
  tr,
  useShopStore,
  type StoreCat,
  type StoreProduct,
} from './shop-store';
import {
  CouponList,
  DailyCheckin,
  filterShopTasks,
  QuestCard,
  QuestDetail,
  TaskCard,
  TaskDetail,
  TaskFilters,
  TasksSummary,
} from './shop-tasks';
import { Badge, CopyButton, Logo, Price, ProductArt, Rating, Segmented, Stepper } from './shop-ui';

type MiniTab = 'store' | 'tasks' | 'orders' | 'wallet' | 'profile';

export function TgShopApp() {
  return (
    <ShopStoreProvider initialLang="fa" isTelegramMode>
      <MiniAppInner />
    </ShopStoreProvider>
  );
}

function MiniAppInner() {
  const {
    lang,
    theme,
    gateRequired,
    gatePassed,
    byId,
    tasks,
    taskStates,
  } = useShopStore();
  const fa = lang === 'fa';

  const [tab, setTab] = useState<MiniTab>('store');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<ShopFigmaTaskDef | null>(null);
  const [activeQuest, setActiveQuest] = useState<ShopQuestDef | null>(null);
  const [topupAmt, setTopupAmt] = useState<number | null>(null);
  const [showRedeem, setShowRedeem] = useState(false);

  const selectedProduct = selectedId ? byId(selectedId) ?? null : null;
  const pendingTasks = tasks.filter((tk) => taskStates[tk.id]?.status !== 'done').length;

  return (
    <div className="vgs" dir={fa ? 'rtl' : 'ltr'} data-vgs-theme={theme}>
      {gateRequired && !gatePassed ? (
        <JoinGateScreen />
      ) : (
        <div className="vgs-mini-wrap">
          {selectedProduct ? (
            <MiniProductScreen
              p={selectedProduct}
              onBack={() => setSelectedId(null)}
              onViewOrders={() => {
                setSelectedId(null);
                setTab('orders');
              }}
            />
          ) : (
            <div style={{ padding: '14px 16px 20px' }}>
              {tab === 'store' && (
                <MiniStoreTab
                  onOpenProduct={(p) => setSelectedId(p.id)}
                  onGoTasks={() => setTab('tasks')}
                  onGoWallet={() => setTab('wallet')}
                />
              )}
              {tab === 'tasks' && (
                <MiniTasksTab
                  onOpenTask={(tk) => setActiveTask(tk)}
                  onOpenQuest={(q) => setActiveQuest(q)}
                />
              )}
              {tab === 'orders' && <MiniOrdersTab />}
              {tab === 'wallet' && (
                <MiniWalletTab
                  onTopUp={(amt) => setTopupAmt(amt)}
                  onOpenRedeem={() => setShowRedeem(true)}
                />
              )}
              {tab === 'profile' && <MiniProfileTab />}
            </div>
          )}

          {/* Floating 5-Tab Glass Bottom Dock */}
          {!selectedProduct && (
            <nav className="vgs-mini-dock">
              {[
                { id: 'store' as const, label: fa ? 'فروشگاه' : 'Store', icon: Store },
                { id: 'tasks' as const, label: fa ? 'تسک‌ها' : 'Tasks', icon: ListChecks, badge: pendingTasks },
                { id: 'orders' as const, label: fa ? 'سفارش‌ها' : 'Orders', icon: Package },
                { id: 'wallet' as const, label: fa ? 'کیف پول' : 'Wallet', icon: Wallet },
                { id: 'profile' as const, label: fa ? 'پروفایل' : 'Profile', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`vgs-mini-tab ${active ? 'is-active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span
                        className="vgs-mono"
                        style={{
                          position: 'absolute',
                          top: 3,
                          insetInlineEnd: 10,
                          minWidth: 16,
                          height: 16,
                          borderRadius: 99,
                          background: 'var(--vg-accent)',
                          color: '#fff',
                          fontSize: 9.5,
                          fontWeight: 800,
                          display: 'grid',
                          placeItems: 'center',
                          padding: '0 4px',
                        }}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      )}

      {/* Top-Up Bottom Sheet */}
      {topupAmt !== null && (
        <div className="vgs-sheet-backdrop" onClick={() => setTopupAmt(null)}>
          <div className="vgs-sheet vgs-anim-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ width: 38, height: 4, borderRadius: 99, background: 'var(--vg-line-strong)', margin: '0 auto 14px' }} />
            <Checkout mode="topup" usd={topupAmt} onClose={() => setTopupAmt(null)} />
          </div>
        </div>
      )}

      {activeTask && <TaskDetail task={activeTask} onClose={() => setActiveTask(null)} />}
      {activeQuest && (
        <QuestDetail
          quest={activeQuest}
          onClose={() => setActiveQuest(null)}
          onSelectSubTask={(tk) => setActiveTask(tk)}
        />
      )}
      {showRedeem && <RedeemGiftModal onClose={() => setShowRedeem(false)} />}
    </div>
  );
}

/* ─────────────────────────── TELEGRAM JOIN GATE ─────────────────────────── */

function JoinGateScreen() {
  const { lang, settings, user, gateError, verifyingGate, verifyGate } = useShopStore();
  const fa = lang === 'fa';
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, position: 'relative', overflow: 'hidden' }}>
      <div className="vgs-grid-bg" style={{ position: 'absolute', inset: 0 }} />
      <div className="vgs-glow-orb" style={{ position: 'absolute', top: -100, width: 360, height: 360, opacity: 0.5 }} />

      <div
        className="vgs-anim-sheet"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 400,
          borderRadius: 28,
          border: '1px solid var(--vg-line-strong)',
          background: 'var(--vg-surface)',
          padding: 24,
          boxShadow: '0 24px 64px -18px rgba(0,0,0,0.7)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Logo sub={fa ? 'استور' : 'Store'} />
        </div>
        <h1 className="vgs-display" style={{ marginTop: 20, fontSize: fa ? 26 : 34, textAlign: 'center' }}>
          {fa ? (
            <>
              برای ورود، <em>عضو شوید</em>
            </>
          ) : (
            <>
              Join to <em>unlock store</em>
            </>
          )}
        </h1>
        <p style={{ marginTop: 8, fontSize: 13, lineHeight: 1.7, color: 'var(--vg-ink-2)', textAlign: 'center' }}>
          {fa
            ? 'برای دسترسی به فروشگاه، تخفیف‌ها و تحویل خودکار سفارش‌ها ابتدا در کانال و گروه رسمی ویگاس عضو شوید.'
            : 'Join our official Telegram channel & community group to unlock deals and instant delivery.'}
        </p>

        <div style={{ marginTop: 20, display: 'grid', gap: 10 }}>
          {settings.channelUrl && (
            <a
              href={settings.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                borderRadius: 16,
                border: `1px solid ${user?.channelJoined ? 'color-mix(in srgb, var(--vg-mint) 40%, transparent)' : 'var(--vg-line-strong)'}`,
                background: 'var(--vg-bg)',
                padding: 14,
              }}
            >
              <span style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(42,171,238,0.16)', color: '#2aabee', display: 'grid', placeItems: 'center' }}>
                <Send size={17} />
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{fa ? 'کانال رسمی ویگاس' : 'Vigas Official Channel'}</div>
                <div className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                  @{settings.channelUsername}
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: user?.channelJoined ? 'var(--vg-mint)' : 'var(--vg-accent)' }}>
                {user?.channelJoined ? (fa ? '✓ عضو' : '✓ Joined') : fa ? 'عضویت' : 'Join'}
              </span>
            </a>
          )}

          {settings.groupUrl && (
            <a
              href={settings.groupUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                borderRadius: 16,
                border: `1px solid ${user?.groupJoined ? 'color-mix(in srgb, var(--vg-mint) 40%, transparent)' : 'var(--vg-line-strong)'}`,
                background: 'var(--vg-bg)',
                padding: 14,
              }}
            >
              <span style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(42,171,238,0.16)', color: '#2aabee', display: 'grid', placeItems: 'center' }}>
                <Users size={17} />
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{fa ? 'گروه گفتگوی ویگاس' : 'Vigas Community Group'}</div>
                <div className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                  @{settings.groupUsername}
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: user?.groupJoined ? 'var(--vg-mint)' : 'var(--vg-accent)' }}>
                {user?.groupJoined ? (fa ? '✓ عضو' : '✓ Joined') : fa ? 'عضویت' : 'Join'}
              </span>
            </a>
          )}
        </div>

        {gateError && (
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 14, background: 'rgba(255,90,90,0.12)', color: 'var(--vg-danger)', padding: '10px 12px', fontSize: 12, fontWeight: 600 }}>
            <AlertCircle size={15} />
            <span>{gateError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void verifyGate()}
          disabled={verifyingGate}
          className="vgs-btn-accent"
          style={{ marginTop: 18, width: '100%', height: 48, borderRadius: 999, fontSize: 14.5, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {verifyingGate && <Loader2 size={16} className="vgs-spin" />}
          {fa ? 'عضو شدم · ورود به فروشگاه' : "I've joined · Continue"}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── MINI STORE TAB ─────────────────────────── */

function MiniStoreTab({
  onOpenProduct,
  onGoTasks,
  onGoWallet,
}: {
  onOpenProduct: (p: StoreProduct) => void;
  onGoTasks: () => void;
  onGoWallet: () => void;
}) {
  const { lang, setLang, theme, setTheme, user, balanceUsd, rate, products, byId, tasks, taskStates } = useShopStore();
  const fa = lang === 'fa';
  const [cat, setCat] = useState<StoreCat>('all');
  const [query, setQuery] = useState('');

  const vigasApi = byId('vigas-api') ?? products[0];
  const chatgpt = byId('chatgpt') ?? products[1];
  const todoCount = tasks.filter((tk) => taskStates[tk.id]?.status !== 'done').length;
  const trending = useMemo(() => products.slice(0, 5), [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (cat !== 'all' && p.cat !== cat) return false;
      if (!q) return true;
      return (
        p.name.en.toLowerCase().includes(q) ||
        p.name.fa.toLowerCase().includes(q) ||
        p.tagline.en.toLowerCase().includes(q) ||
        p.tagline.fa.toLowerCase().includes(q)
      );
    });
  }, [cat, products, query]);

  return (
    <div className="vgs-anim-fade" style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', minWidth: 0 }}>
      {/* Top User + Balance Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 13,
              background: 'linear-gradient(145deg,#ff8a3d,#ff5b1f)',
              color: '#fff',
              fontSize: 15,
              fontWeight: 900,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {(user?.firstName || 'V').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--vg-ink-3)' }}>{fa ? 'سلام،' : 'Hello,'}</div>
            <div style={{ fontSize: 14.5, fontWeight: 800 }}>{user?.firstName || (fa ? 'کاربر ویگاس' : 'Vigas Member')}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Theme"
            style={{ width: 32, height: 32, borderRadius: 999, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', display: 'grid', placeItems: 'center' }}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            type="button"
            onClick={() => setLang(fa ? 'en' : 'fa')}
            className="vgs-mono"
            style={{ height: 32, borderRadius: 999, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: '0 10px', fontSize: 11, fontWeight: 700 }}
          >
            {fa ? 'EN' : 'فا'}
          </button>
          <button
            type="button"
            onClick={onGoWallet}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: 34,
              borderRadius: 999,
              border: '1px solid var(--vg-line-strong)',
              background: 'var(--vg-surface)',
              paddingInlineStart: 10,
              paddingInlineEnd: 4,
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            <span className="vgs-num">{formatMoney(balanceUsd, lang, { short: true, rate })}</span>
            <span style={{ width: 24, height: 24, borderRadius: 99, background: 'var(--vg-accent)', color: '#fff', display: 'grid', placeItems: 'center' }}>
              <Plus size={13} />
            </span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ position: 'relative' }}>
        <Search size={15} color="var(--vg-ink-3)" style={{ position: 'absolute', top: '50%', insetInlineStart: 14, transform: 'translateY(-50%)' }} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={fa ? 'جستجوی ChatGPT، گیفت کارت، API…' : 'Search ChatGPT, gift cards, API…'}
          style={{
            width: '100%',
            height: 44,
            borderRadius: 15,
            border: '1px solid var(--vg-line-strong)',
            background: 'var(--vg-surface)',
            paddingInlineStart: 40,
            paddingInlineEnd: 14,
            fontSize: 13.5,
            outline: 'none',
          }}
        />
      </div>

      {/* Horizontal Snap Promo Carousel */}
      {!query && (
        <div
          className="vgs-no-bar"
          style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', marginInline: -16, paddingInline: 16 }}
        >
          {vigasApi && (
            <button
              type="button"
              onClick={() => onOpenProduct(vigasApi)}
              style={{
                minWidth: 280,
                scrollSnapAlign: 'start',
                borderRadius: 22,
                background: 'radial-gradient(120% 120% at 85% 110%,#ff5b1f 0%,#3a1306 46%,#0d0a08 78%)',
                color: '#fff',
                padding: 18,
                textAlign: 'start',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <span className="vgs-mono" style={{ borderRadius: 99, background: 'rgba(63,214,139,0.2)', color: '#3fd68b', padding: '2px 8px', fontSize: 10, fontWeight: 800 }}>
                {fa ? '۰٪ کارمزد' : '0% MARKUP'}
              </span>
              <div style={{ marginTop: 10, fontSize: 19, fontWeight: 900 }}>{fa ? 'اعتبار API ویگاس' : 'Vigas API Credit'}</div>
              <div style={{ marginTop: 3, fontSize: 12, opacity: 0.78 }}>{fa ? '۷۵ مدل با یک کلید · از ۵ دلار' : '75 models · one key · from $5'}</div>
            </button>
          )}

          {chatgpt && (
            <button
              type="button"
              onClick={() => onOpenProduct(chatgpt)}
              style={{
                minWidth: 245,
                scrollSnapAlign: 'start',
                borderRadius: 22,
                background: 'linear-gradient(145deg,#181715,#241f1a)',
                color: '#fff',
                padding: 18,
                textAlign: 'start',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <span style={{ borderRadius: 99, background: 'rgba(255,91,31,0.22)', color: '#ff8a3d', padding: '2px 8px', fontSize: 10, fontWeight: 800 }}>
                −55%
              </span>
              <div style={{ marginTop: 10, fontSize: 19, fontWeight: 900 }}>ChatGPT Plus</div>
              <div style={{ marginTop: 3, fontSize: 12, opacity: 0.78 }}>{fa ? 'فعال‌سازی رسمی روی اکانت شخصی' : 'Official personal upgrade'}</div>
            </button>
          )}
        </div>
      )}

      {/* Green TasksPromo Banner */}
      {!query && (
        <button
          type="button"
          onClick={onGoTasks}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderRadius: 18,
            border: '1px solid color-mix(in srgb, var(--vg-mint) 35%, transparent)',
            background: 'color-mix(in srgb, var(--vg-mint) 11%, var(--vg-surface))',
            padding: '12px 14px',
            textAlign: 'start',
          }}
        >
          <span style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(63,214,139,0.2)', color: 'var(--vg-mint)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Gift size={18} />
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--vg-mint)' }}>
              {fa ? `${formatNum(todoCount, lang)} تسک و باکس جایزه فعال` : `${todoCount} tasks & reward boxes`}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--vg-ink-2)' }}>
              {fa ? 'اشتراک Gemini و تخفیف ۵۰٪ رایگان بگیر' : 'Earn free Gemini Pro & 50% off tickets'}
            </div>
          </div>
          {fa ? <ChevronLeft size={16} color="var(--vg-mint)" /> : <ChevronRight size={16} color="var(--vg-mint)" />}
        </button>
      )}

      {/* Category Pills */}
      <div className="vgs-no-bar" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginInline: -16, paddingInline: 16 }}>
        {STORE_CATS.map((c) => {
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              style={{
                borderRadius: 999,
                padding: '7px 14px',
                fontSize: 12.5,
                fontWeight: active ? 800 : 600,
                border: `1px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                background: active ? 'color-mix(in srgb, var(--vg-accent) 15%, transparent)' : 'var(--vg-surface)',
                color: active ? 'var(--vg-accent)' : 'var(--vg-ink-2)',
                whiteSpace: 'nowrap',
              }}
            >
              {tr(c.label, lang)}
            </button>
          );
        })}
      </div>

      {/* Numbered Trending Strip */}
      {cat === 'all' && !query && (
        <div>
          <div style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 10 }}>{fa ? 'پرفروش‌های امروز' : 'Trending now'}</div>
          <div className="vgs-no-bar" style={{ display: 'flex', gap: 10, overflowX: 'auto', marginInline: -16, paddingInline: 16 }}>
            {trending.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenProduct(p)}
                style={{
                  minWidth: 164,
                  borderRadius: 18,
                  border: '1px solid var(--vg-line)',
                  background: 'var(--vg-surface)',
                  padding: 10,
                  textAlign: 'start',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <ProductArt p={p} size="md" />
                  <span
                    className="vgs-mono"
                    style={{
                      position: 'absolute',
                      top: 6,
                      insetInlineStart: 6,
                      width: 22,
                      height: 22,
                      borderRadius: 99,
                      background: 'rgba(0,0,0,0.68)',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 800,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {idx + 1}
                  </span>
                </div>
                <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tr(p.name, lang)}
                </div>
                {p.plans[0] && <Price usd={p.plans[0].usd} short style={{ fontSize: 13, fontWeight: 800, marginTop: 3 }} />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2-Col Product Grid */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 14.5, fontWeight: 800 }}>{fa ? 'همه محصولات' : 'All products'}</span>
          <span className="vgs-mono" style={{ fontSize: 11, color: 'var(--vg-ink-3)' }}>
            {formatNum(filtered.length, lang)}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, width: '100%' }}>
          {filtered.map((p) => (
            <button key={p.id} type="button" onClick={() => onOpenProduct(p)} className="vgs-card" style={{ padding: 9, borderRadius: 18, minWidth: 0, width: '100%' }}>
              <ProductArt p={p} size="md" style={{ width: '100%' }} />
              <div style={{ padding: '9px 2px 2px', width: '100%', minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tr(p.name, lang)}
                </div>
                <div style={{ fontSize: 11, color: 'var(--vg-ink-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>
                  {tr(p.tagline, lang)}
                </div>
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4 }}>
                  {p.plans[0] && <Price usd={p.plans[0].usd} short style={{ fontSize: 13, fontWeight: 900 }} />}
                  <Badge type={p.badge} />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── MINI PRODUCT SCREEN ─────────────────────────── */

function MiniProductScreen({
  p,
  onBack,
  onViewOrders,
}: {
  p: StoreProduct;
  onBack: () => void;
  onViewOrders: () => void;
}) {
  const { lang, rate } = useShopStore();
  const fa = lang === 'fa';
  const [pi, setPi] = useState(0);
  const [qty, setQty] = useState(1);
  const [openCheckout, setOpenCheckout] = useState(false);

  const plan = p.plans[pi] ?? p.plans[0];
  const BackIcon = fa ? ChevronRight : ChevronLeft;
  if (!plan) return null;

  return (
    <div className="vgs-anim-fade" style={{ padding: '14px 16px 104px', position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <button
          type="button"
          onClick={onBack}
          style={{ width: 36, height: 36, borderRadius: 999, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-surface)', display: 'grid', placeItems: 'center' }}
        >
          <BackIcon size={18} />
        </button>
        <Badge type={p.badge} />
      </div>

      <ProductArt p={p} size="lg" />

      <div style={{ marginTop: 16 }}>
        <h1 style={{ fontSize: 23, fontWeight: 900, margin: 0 }}>{tr(p.name, lang)}</h1>
        <p style={{ marginTop: 4, fontSize: 13, color: 'var(--vg-ink-2)' }}>{tr(p.tagline, lang)}</p>
        <div style={{ marginTop: 8 }}>
          <Rating value={p.rating} sold={p.sold} />
        </div>
      </div>

      {/* Plans */}
      <div style={{ marginTop: 18 }}>
        <div className="vgs-kicker" style={{ marginBottom: 8 }}>
          {fa ? 'انتخاب پلن' : 'Choose a plan'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: p.plans.length === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {p.plans.map((pl, idx) => {
            const active = pi === idx;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => setPi(idx)}
                style={{
                  borderRadius: 16,
                  border: `1px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: active ? 'color-mix(in srgb, var(--vg-accent) 12%, var(--vg-surface))' : 'var(--vg-surface)',
                  padding: 12,
                  textAlign: 'start',
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>{tr(pl.label, lang)}</div>
                <div style={{ fontSize: 11, color: 'var(--vg-ink-3)' }}>{tr(pl.note, lang)}</div>
                <div style={{ marginTop: 8 }}>
                  <Price usd={pl.usd} was={pl.was} short style={{ fontSize: 14.5, fontWeight: 900 }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quantity */}
      <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: '10px 14px' }}>
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{fa ? 'تعداد' : 'Quantity'}</span>
        <Stepper value={qty} onChange={setQty} max={Math.min(10, p.stock)} />
      </div>

      {/* Features */}
      <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
        <div className="vgs-kicker">{fa ? 'چه چیزی دریافت می‌کنید' : 'What you get'}</div>
        {p.features[lang].map((f, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--vg-ink-2)' }}>
            <Check size={14} color="var(--vg-mint)" strokeWidth={3} />
            {f}
          </div>
        ))}
      </div>

      {/* 3 Trust Tiles */}
      <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {[
          [Zap, fa ? 'تحویل آنی' : 'Instant'],
          [ShieldCheck, fa ? 'گارانتی' : 'Warranty'],
          [Headphones, fa ? '۲۴/۷' : '24/7'],
        ].map(([I, lbl], idx) => {
          const Icon = I as typeof Zap;
          return (
            <div key={idx} style={{ borderRadius: 14, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: '10px 6px', textAlign: 'center', fontSize: 11.5, fontWeight: 700, color: 'var(--vg-ink-2)' }}>
              <Icon size={15} color="var(--vg-accent)" style={{ margin: '0 auto 4px' }} />
              {lbl as string}
            </div>
          );
        })}
      </div>

      {/* Sticky Buy CTA */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(460px, 100vw)',
          padding: '12px 16px 20px',
          background: 'color-mix(in srgb, var(--vg-bg) 90%, transparent)',
          backdropFilter: 'blur(18px)',
          borderTop: '1px solid var(--vg-line)',
          zIndex: 55,
        }}
      >
        <button
          type="button"
          onClick={() => setOpenCheckout(true)}
          className="vgs-btn-accent"
          style={{ width: '100%', height: 50, borderRadius: 999, fontSize: 15, fontWeight: 800 }}
        >
          {fa ? 'خرید با' : 'Buy for'} {formatMoney(plan.usd * qty, lang, { rate })}
        </button>
      </div>

      {openCheckout && (
        <div className="vgs-sheet-backdrop" onClick={() => setOpenCheckout(false)}>
          <div className="vgs-sheet vgs-anim-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ width: 38, height: 4, borderRadius: 99, background: 'var(--vg-line-strong)', margin: '0 auto 14px' }} />
            <Checkout
              mode="order"
              product={p}
              plan={plan}
              qty={qty}
              usd={plan.usd * qty}
              onClose={() => setOpenCheckout(false)}
              onViewOrders={onViewOrders}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── MINI TASKS / ORDERS / WALLET / PROFILE ─────────────────────────── */

function MiniTasksTab({ onOpenTask, onOpenQuest }: { onOpenTask: (t: ShopFigmaTaskDef) => void; onOpenQuest: (q: ShopQuestDef) => void }) {
  const { lang, tasks, taskStates, quests } = useShopStore();
  const fa = lang === 'fa';
  const [f, setF] = useState<'all' | 'todo' | 'done'>('todo');
  const list = filterShopTasks(f, tasks, taskStates);

  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 16 }}>
      <h2 className="vgs-display" style={{ fontSize: fa ? 28 : 36 }}>
        {fa ? (
          <>
            تسک بزن، <em>پاداش بگیر</em>
          </>
        ) : (
          <>
            Do tasks, <em>get paid</em>
          </>
        )}
      </h2>
      <TasksSummary />
      <DailyCheckin />

      <div>
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 10 }}>{fa ? 'باکس‌های جایزه' : 'Reward boxes'}</div>
        <div style={{ display: 'grid', gap: 10 }}>
          {quests.map((q) => (
            <QuestCard key={q.id} q={q} onOpen={() => onOpenQuest(q)} />
          ))}
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>{fa ? 'تسک‌های تکی' : 'Single tasks'}</span>
          <TaskFilters value={f} onChange={setF} />
        </div>
        <div style={{ display: 'grid', gap: 9 }}>
          {list.map((tk) => (
            <TaskCard key={tk.id} task={tk} onOpen={() => onOpenTask(tk)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MiniOrdersTab() {
  const { orders, lang } = useShopStore();
  const fa = lang === 'fa';
  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 14 }}>
      <h2 className="vgs-display" style={{ fontSize: fa ? 28 : 36 }}>
        {fa ? (
          <>
            سفارش‌های <em>من</em>
          </>
        ) : (
          <>
            My <em>orders</em>
          </>
        )}
      </h2>
      {orders.length === 0 ? (
        <div style={{ borderRadius: 20, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 36, textAlign: 'center', fontSize: 13, color: 'var(--vg-ink-3)' }}>
          {fa ? 'هنوز سفارشی ثبت نکرده‌اید.' : 'No orders yet.'}
        </div>
      ) : (
        orders.map((o) => <OrderRow key={o.id} o={o} />)
      )}
    </div>
  );
}

function MiniWalletTab({ onTopUp, onOpenRedeem }: { onTopUp: (amt: number) => void; onOpenRedeem: () => void }) {
  const { lang, balanceUsd, rate, referralBotLink } = useShopStore();
  const fa = lang === 'fa';

  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 18 }}>
      {/* Glowing Wallet Card */}
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 24, background: '#0d0a08', color: '#fff', padding: 22, border: '1px solid var(--vg-line-strong)' }}>
        <div style={{ position: 'absolute', bottom: -100, insetInlineEnd: -40, width: 260, height: 260, borderRadius: 999, background: 'radial-gradient(closest-side,#ff5b1f,transparent)', opacity: 0.7 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Logo />
            <span className="vgs-mono" style={{ fontSize: 10.5, opacity: 0.7 }}>
              {fa ? 'IRT · تومان' : 'USD'}
            </span>
          </div>
          <div style={{ marginTop: 22, fontSize: 12, opacity: 0.6 }}>{fa ? 'موجودی قابل استفاده' : 'Available balance'}</div>
          <div className="vgs-num" style={{ marginTop: 4, fontSize: 34, fontWeight: 900 }}>
            {formatMoney(balanceUsd, lang, { short: true, rate })}
            {fa && <span style={{ fontSize: 13, opacity: 0.6, marginInlineStart: 6 }}>تومان</span>}
          </div>
          <div className="vgs-mono" style={{ marginTop: 6, fontSize: 11.5, color: '#3fd68b' }}>
            ≈ {formatMoney(balanceUsd, fa ? 'en' : 'fa', { rate })}
          </div>
        </div>
      </div>

      {/* 4 Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {[
          { icon: Plus, label: fa ? 'شارژ' : 'Top up', onClick: () => onTopUp(10) },
          { icon: Gift, label: fa ? 'کد هدیه' : 'Redeem', onClick: onOpenRedeem },
          { icon: Sparkles, label: fa ? 'تخفیف' : 'Coupons', onClick: () => undefined },
          {
            icon: Share2,
            label: fa ? 'دعوت' : 'Invite',
            onClick: () => {
              navigator.clipboard?.writeText(referralBotLink).catch(() => undefined);
            },
          },
        ].map((a, i) => {
          const Icon = a.icon;
          return (
            <button
              key={i}
              type="button"
              onClick={a.onClick}
              style={{
                borderRadius: 16,
                border: '1px solid var(--vg-line)',
                background: 'var(--vg-surface)',
                padding: '12px 6px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                fontWeight: 700,
              }}
            >
              <Icon size={17} color="var(--vg-accent)" />
              {a.label}
            </button>
          );
        })}
      </div>

      {/* Quick Top-Up Presets */}
      <div>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>{fa ? 'شارژ سریع' : 'Quick top up'}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {TOPUP_PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onTopUp(v)}
              style={{
                borderRadius: 14,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                padding: '11px 4px',
                fontSize: 12.5,
                fontWeight: 800,
              }}
            >
              <Price usd={v} short />
            </button>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 8 }}>{fa ? 'کدهای تخفیف من' : 'My discount codes'}</div>
        <CouponList />
      </div>

      <div>
        <div style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 8 }}>{fa ? 'تراکنش‌ها' : 'Activity'}</div>
        <TxnList />
      </div>
    </div>
  );
}

function MiniProfileTab() {
  const { lang, setLang, theme, setTheme, user, referralBotLink, settings } = useShopStore();
  const fa = lang === 'fa';
  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 14 }}>
      <h2 className="vgs-display" style={{ fontSize: fa ? 28 : 36 }}>
        {fa ? 'پروفایل' : 'Profile'}
      </h2>

      <div style={{ borderRadius: 20, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 48, height: 48, borderRadius: 15, background: 'linear-gradient(145deg,#ff8a3d,#ff5b1f)', color: '#fff', fontSize: 20, fontWeight: 900, display: 'grid', placeItems: 'center' }}>
          {(user?.firstName || 'V').slice(0, 1).toUpperCase()}
        </div>
        <div>
          <div style={{ fontSize: 15.5, fontWeight: 800 }}>{user?.firstName || (fa ? 'کاربر ویگاس' : 'Vigas Member')}</div>
          <div className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
            {user?.tgUsername ? `@${user.tgUsername}` : `Ref: ${user?.refCode || 'VG'}`}
          </div>
        </div>
      </div>

      <div style={{ borderRadius: 20, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 16, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{fa ? 'زبان و واحد پول' : 'Language & Currency'}</span>
          <Segmented value={lang} onChange={setLang} options={[{ v: 'fa', label: 'فارسی · تومان' }, { v: 'en', label: 'EN · USD' }]} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{fa ? 'ظاهر برنامه' : 'Appearance'}</span>
          <Segmented value={theme} onChange={setTheme} options={[{ v: 'dark', label: fa ? 'تاریک' : 'Dark' }, { v: 'light', label: fa ? 'روشن' : 'Light' }]} />
        </div>
      </div>

      <div style={{ borderRadius: 20, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 16 }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>
          {fa ? `لینک دعوت (${settings.referralPct}٪ کمیسیون)` : `Invite link (${settings.referralPct}% commission)`}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 12, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: '8px 10px' }}>
          <span className="vgs-mono" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {referralBotLink}
          </span>
          <CopyButton text={referralBotLink} />
        </div>
      </div>

      <a
        href="https://shop.vigas.app"
        className="vgs-btn-ghost"
        style={{ height: 46, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13.5, fontWeight: 700 }}
      >
        <Store size={15} />
        {fa ? 'باز کردن نسخه وب (shop.vigas.app)' : 'Open Web Store (shop.vigas.app)'}
      </a>
    </div>
  );
}
