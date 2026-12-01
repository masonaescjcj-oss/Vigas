'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Gift,
  Headphones,
  ListChecks,
  Moon,
  Package,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  User,
  Wallet,
  Zap,
} from 'lucide-react';
import type { ShopCatalogData, ShopFigmaTaskDef, ShopQuestDef } from '@vigas/db';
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

type AppTab = 'store' | 'tasks' | 'orders' | 'wallet' | 'profile';

export function WebShopClient({
  initialCatalog,
  initialProductSlug,
}: {
  initialCatalog: ShopCatalogData;
  initialProductSlug?: string;
}) {
  return (
    <ShopStoreProvider initialCatalog={initialCatalog} initialLang="fa">
      <WebStoreInner initialProductSlug={initialProductSlug} />
    </ShopStoreProvider>
  );
}

function WebStoreInner({ initialProductSlug }: { initialProductSlug?: string }) {
  const { lang, theme, byId } = useShopStore();
  const initialProduct = initialProductSlug ? byId(initialProductSlug) ?? null : null;
  const [surface, setSurface] = useState<'landing' | 'app'>(initialProduct ? 'app' : 'landing');
  const [tab, setTab] = useState<AppTab>('store');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(initialProduct?.id ?? null);
  const [activeTask, setActiveTask] = useState<ShopFigmaTaskDef | null>(null);
  const [activeQuest, setActiveQuest] = useState<ShopQuestDef | null>(null);
  const [showRedeem, setShowRedeem] = useState(false);

  const selectedProduct = selectedProductId ? byId(selectedProductId) ?? null : null;

  const enterApp = (nextTab: AppTab = 'store', p?: StoreProduct | null) => {
    setTab(nextTab);
    setSelectedProductId(p ? p.id : null);
    setSurface('app');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="vgs" dir={lang === 'fa' ? 'rtl' : 'ltr'} data-vgs-theme={theme}>
      {surface === 'landing' ? (
        <LandingView
          onEnterApp={enterApp}
          onOpenTask={(tk) => setActiveTask(tk)}
          onOpenQuest={(q) => setActiveQuest(q)}
        />
      ) : (
        <WebAppView
          tab={tab}
          selectedProduct={selectedProduct}
          onGo={(nextTab, p) => {
            setTab(nextTab);
            setSelectedProductId(p ? p.id : null);
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onBackToLanding={() => setSurface('landing')}
          onOpenTask={(tk) => setActiveTask(tk)}
          onOpenQuest={(q) => setActiveQuest(q)}
          onOpenRedeem={() => setShowRedeem(true)}
        />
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

/* ─────────────────────────── EDITORIAL LANDING ─────────────────────────── */

function LandingView({
  onEnterApp,
  onOpenTask,
  onOpenQuest,
}: {
  onEnterApp: (tab?: AppTab, p?: StoreProduct | null) => void;
  onOpenTask: (t: ShopFigmaTaskDef) => void;
  onOpenQuest: (q: ShopQuestDef) => void;
}) {
  const { lang, setLang, theme, setTheme, products, tasks, quests, rate } = useShopStore();
  const fa = lang === 'fa';
  const Arrow = fa ? ArrowLeft : ArrowRight;

  const liveDeals = useMemo(() => {
    const ids = ['chatgpt', 'claude', 'gemini', 'cursor', 'vigas-api'];
    const picked = ids.map((id) => products.find((p) => p.id === id)).filter((x): x is StoreProduct => Boolean(x));
    return picked.length >= 4 ? picked : products.slice(0, 5);
  }, [products]);

  const bestSellers = useMemo(() => products.slice(0, 8), [products]);
  const tickerItems = useMemo(() => [...products.slice(0, 10), ...products.slice(0, 10)], [products]);

  return (
    <div>
      {/* Sticky Header */}
      <header className="vgs-header">
        <div className="vgs-header-inner">
          <a href="https://vigas.app" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <Logo sub={fa ? 'استور' : 'Store'} />
          </a>

          <nav className="vgs-nav" style={{ marginInlineStart: 12 }}>
            <a href="https://vigas.app/models">{fa ? 'مدل‌ها' : 'Models'}</a>
            <a href="https://vigas.app/leaderboard">{fa ? 'رتبه‌بندی' : 'Leaderboard'}</a>
            <a href="https://vigas.app/tools">{fa ? 'ابزارها' : 'Tools'}</a>
            <a href="https://vigas.app/news">{fa ? 'اخبار' : 'News'}</a>
            <a href="https://vigas.app/api">API</a>
            <a
              href="#store-catalog"
              onClick={(e) => {
                e.preventDefault();
                onEnterApp('store');
              }}
              className="is-active"
            >
              {fa ? 'فروشگاه' : 'Store'}
            </a>
          </nav>

          <div style={{ marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <Segmented
              value={lang}
              onChange={setLang}
              options={[
                { v: 'fa', label: 'فا' },
                { v: 'en', label: 'EN' },
              ]}
            />

            <a
              href="/tg-shop"
              className="vgs-btn-ghost vgs-hide-sm"
              style={{
                height: 36,
                borderRadius: 999,
                padding: '0 14px',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Send size={13} color="#2aabee" />
              {fa ? 'مینی‌اپ تلگرام' : 'TG Mini App'}
            </a>

            <button
              type="button"
              onClick={() => onEnterApp('store')}
              className="vgs-btn-accent"
              style={{
                height: 36,
                borderRadius: 999,
                padding: '0 16px',
                fontSize: 12.5,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {fa ? 'ورود به فروشگاه' : 'Open Store'}
              <Arrow size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* LIVE Marquee Ticker */}
      <div
        style={{
          borderBottom: '1px solid var(--vg-line)',
          background: 'var(--vg-surface)',
          height: 38,
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '0 14px',
            height: '100%',
            background: 'var(--vg-surface)',
            borderInlineEnd: '1px solid var(--vg-line)',
            fontSize: 11,
            fontWeight: 800,
            color: 'var(--vg-mint)',
            flexShrink: 0,
          }}
        >
          <span className="vgs-pulse" style={{ width: 7, height: 7, borderRadius: 99, background: 'var(--vg-mint)' }} />
          LIVE
        </div>
        <div style={{ overflow: 'hidden', flex: 1 }}>
          <div className="vgs-anim-marquee" dir="ltr">
            {tickerItems.map((p, idx) => {
              const pl = p.plans[0];
              const pct = pl?.was && pl.was > pl.usd ? Math.round(((pl.was - pl.usd) / pl.was) * 100) : 0;
              return (
                <button
                  key={`${p.id}-${idx}`}
                  type="button"
                  onClick={() => onEnterApp('store', p)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '0 18px',
                    fontSize: 12,
                    color: 'var(--vg-ink-2)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <strong style={{ color: 'var(--vg-ink)', fontWeight: 700 }}>{tr(p.name, lang)}</strong>
                  <span className="vgs-mono" style={{ color: 'var(--vg-ink-2)' }}>
                    {pl ? formatMoney(pl.usd, lang, { short: true, rate }) : ''}
                  </span>
                  {pct > 0 && (
                    <span className="vgs-mono" style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--vg-mint)' }}>
                      -{pct}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Split Hero */}
      <section style={{ position: 'relative', overflow: 'hidden' }}>
        <div className="vgs-grid-bg" style={{ position: 'absolute', inset: 0 }} />
        <div
          className="vgs-glow-orb"
          style={{ position: 'absolute', top: -120, insetInlineStart: '18%', width: 520, height: 520, opacity: 0.4 }}
        />

        <div className="vgs-container" style={{ position: 'relative', zIndex: 1 }}>
          <div className="vgs-hero-grid">
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  borderRadius: 999,
                  border: '1px solid var(--vg-line-strong)',
                  background: 'var(--vg-surface)',
                  padding: '5px 13px',
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--vg-ink-2)',
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: 99, background: 'var(--vg-accent)' }} />
                {fa ? 'فروشگاه رسمی ویگاس · تحویل آنی' : 'Official Vigas Store · Instant delivery'}
              </div>

              <h1
                className="vgs-display"
                style={{
                  marginTop: 22,
                  fontSize: fa ? 'clamp(36px, 5vw, 58px)' : 'clamp(48px, 6.2vw, 76px)',
                }}
              >
                {fa ? (
                  <>
                    هر ابزار هوش مصنوعی.
                    <br />
                    <em>یک کیف پول،</em> تحویل آنی.
                  </>
                ) : (
                  <>
                    Every AI tool.
                    <br />
                    <em>One wallet,</em> instant delivery.
                  </>
                )}
              </h1>

              <p style={{ marginTop: 20, maxWidth: 520, fontSize: 15.5, lineHeight: 1.75, color: 'var(--vg-ink-2)' }}>
                {fa
                  ? 'اشتراک رسمی ChatGPT Plus، Claude Pro، Gemini، Cursor، کلید API ویگاس و گیفت‌کارت‌ها — پرداخت با کارت به کارت، کیف پول یا رمزارز و تحویل در چند ثانیه.'
                  : 'Official ChatGPT Plus, Claude Pro, Gemini, Cursor, Vigas API credits and gift cards — pay by wallet or crypto and receive your code in seconds.'}
              </p>

              <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => onEnterApp('store')}
                  className="vgs-btn-accent"
                  style={{
                    height: 50,
                    borderRadius: 999,
                    padding: '0 26px',
                    fontSize: 14.5,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {fa ? 'ورود به فروشگاه' : 'Browse catalog'}
                  <Arrow size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterApp('tasks')}
                  className="vgs-btn-ghost"
                  style={{
                    height: 50,
                    borderRadius: 999,
                    padding: '0 22px',
                    fontSize: 14.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Gift size={16} color="var(--vg-gold)" />
                  {fa ? 'کسب اعتبار و باکس جایزه' : 'Earn credit & boxes'}
                </button>
              </div>

              <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12.5, color: 'var(--vg-ink-3)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={14} color="var(--vg-accent)" />
                  {fa ? 'تحویل ۲.۴ ثانیه‌ای' : '2.4s avg delivery'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={14} color="var(--vg-mint)" />
                  {fa ? 'گارانتی کامل دوره' : 'Full period warranty'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Headphones size={14} color="var(--vg-gold)" />
                  {fa ? 'پشتیبانی ۲۴/۷ تلگرام' : '24/7 Telegram support'}
                </span>
              </div>
            </div>

            {/* LiveDeals Glass Panel */}
            <div
              style={{
                borderRadius: 28,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                padding: 20,
                boxShadow: '0 28px 64px -24px rgba(0,0,0,0.65)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="vgs-pulse" style={{ width: 8, height: 8, borderRadius: 99, background: 'var(--vg-mint)' }} />
                  <span style={{ fontSize: 13.5, fontWeight: 800 }}>
                    {fa ? 'قیمت‌های زنده امروز' : "Today's live deals"}
                  </span>
                </div>
                <span className="vgs-mono" style={{ fontSize: 11, color: 'var(--vg-ink-3)' }}>
                  {fa ? 'تحویل آنی' : 'INSTANT'}
                </span>
              </div>

              <div style={{ display: 'grid', gap: 9 }}>
                {liveDeals.map((p) => {
                  const pl = p.plans[0];
                  const savePct = pl?.was && pl.was > pl.usd ? Math.round(((pl.was - pl.usd) / pl.was) * 100) : 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onEnterApp('store', p)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        width: '100%',
                        borderRadius: 16,
                        border: '1px solid var(--vg-line)',
                        background: 'var(--vg-bg)',
                        padding: '10px 12px',
                        textAlign: 'start',
                        transition: 'border-color 0.15s ease',
                      }}
                    >
                      <ProductArt p={p} size="sm" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800 }}>{tr(p.name, lang)}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tr(p.tagline, lang)}
                        </div>
                      </div>
                      <div style={{ textAlign: 'end', flexShrink: 0 }}>
                        {pl && <Price usd={pl.usd} was={pl.was} short style={{ fontSize: 14, fontWeight: 800 }} />}
                        {savePct > 0 && (
                          <div className="vgs-mono" style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--vg-mint)' }}>
                            −{formatNum(savePct, lang)}٪
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Stats Strip */}
      <section style={{ borderTop: '1px solid var(--vg-line)', borderBottom: '1px solid var(--vg-line)', background: 'var(--vg-surface)' }}>
        <div className="vgs-container">
          <div className="vgs-stats-strip">
            {[
              [fa ? '۱۴۰+' : '140+', fa ? 'محصول و پلن فعال' : 'Products & plans'],
              [fa ? '۲.۴ ثانیه' : '2.4s', fa ? 'میانگین زمان تحویل' : 'Average delivery'],
              [fa ? '۳۸K+' : '38K+', fa ? 'سفارش تحویل‌شده' : 'Orders delivered'],
              ['$0', fa ? 'کارمزد API و رمزارز' : 'Markup on API & crypto'],
            ].map(([val, label], i) => (
              <div key={i}>
                <div className="vgs-display vgs-num" style={{ fontSize: fa ? 36 : 46, color: i === 3 ? 'var(--vg-accent)' : 'var(--vg-ink)' }}>
                  {val}
                </div>
                <div style={{ marginTop: 6, fontSize: 13, color: 'var(--vg-ink-2)' }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works — 3 Steps */}
      <section style={{ padding: '72px 0' }}>
        <div className="vgs-container">
          <div className="vgs-kicker">{fa ? 'چطور کار می‌کند؟' : 'How it works'}</div>
          <h2 className="vgs-display" style={{ marginTop: 10, fontSize: fa ? 38 : 52 }}>
            {fa ? (
              <>
                سه قدم تا <em>تحویل آنی</em>
              </>
            ) : (
              <>
                Three steps to <em>delivered</em>
              </>
            )}
          </h2>
          <div className="vgs-grid-3" style={{ marginTop: 28 }}>
            {[
              {
                num: '01',
                title: fa ? 'محصول و پلن را انتخاب کن' : 'Pick a product',
                desc: fa
                  ? 'از میان اشتراک‌های هوش مصنوعی، کلید API ویگاس یا گیفت‌کارت‌ها پلن دلخواهت را انتخاب کن.'
                  : 'Choose from AI subscriptions, zero-markup Vigas API credits, or global gift cards.',
                icon: Store,
              },
              {
                num: '02',
                title: fa ? 'به روش خودت پرداخت کن' : 'Pay your way',
                desc: fa
                  ? 'پرداخت با کیف پول، کارت به کارت با مبلغ یکتا، تتر، تون، AvexPay یا تلگرام استارز.'
                  : 'Pay via Vigas Wallet, Card-to-Card, USDT/TON/TRX, AvexPay, OxaPay, or Telegram Stars.',
                icon: CreditCard,
              },
              {
                num: '03',
                title: fa ? 'فوری تحویل بگیر' : 'Get it instantly',
                desc: fa
                  ? 'کد دیجیتال یا اعتبار API بلافاصله در سفارش‌ها و ربات تلگرام برایت ارسال می‌شود.'
                  : 'Digital codes and API credits arrive immediately in Orders and your Telegram bot.',
                icon: Zap,
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.num}
                  style={{
                    borderRadius: 24,
                    border: '1px solid var(--vg-line)',
                    background: 'var(--vg-surface)',
                    padding: 24,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="vgs-mono" style={{ fontSize: 12, fontWeight: 800, color: 'var(--vg-accent)' }}>
                      {s.num}
                    </span>
                    <span style={{ width: 38, height: 38, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)', color: 'var(--vg-accent)' }}>
                      <Icon size={18} />
                    </span>
                  </div>
                  <h3 style={{ marginTop: 18, fontSize: 18, fontWeight: 800 }}>{s.title}</h3>
                  <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.7, color: 'var(--vg-ink-2)' }}>{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Best Sellers 8-Product Grid */}
      <section id="store-catalog" style={{ padding: '20px 0 76px' }}>
        <div className="vgs-container">
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div className="vgs-kicker">{fa ? 'پرفروش‌ترین‌ها' : 'Best sellers'}</div>
              <h2 className="vgs-display" style={{ marginTop: 8, fontSize: fa ? 38 : 52 }}>
                {fa ? (
                  <>
                    محبوب‌ترین ابزارهای <em>هوش مصنوعی</em>
                  </>
                ) : (
                  <>
                    Most popular <em>picks</em>
                  </>
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterApp('store')}
              className="vgs-btn-ghost"
              style={{ height: 42, borderRadius: 999, padding: '0 18px', fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {fa ? `مشاهده همه ${formatNum(products.length, lang)} محصول` : `See all ${products.length} products`}
              <Arrow size={14} />
            </button>
          </div>

          <div className="vgs-grid-4" style={{ marginTop: 24 }}>
            {bestSellers.map((p) => (
              <ProductCard key={p.id} p={p} onOpen={() => onEnterApp('store', p)} />
            ))}
          </div>
        </div>
      </section>

      {/* Tasks & Reward Boxes Promo Section */}
      <section style={{ padding: '0 0 76px' }}>
        <div className="vgs-container">
          <div className="vgs-tasks-promo">
            <div
              className="vgs-glow-orb"
              style={{ position: 'absolute', bottom: -140, insetInlineEnd: -80, width: 420, height: 420, opacity: 0.45 }}
            />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div className="vgs-kicker" style={{ color: 'var(--vg-mint)' }}>
                {fa ? 'تسک و باکس جایزه' : 'Earn credit & boxes'}
              </div>
              <h2 className="vgs-display" style={{ marginTop: 10, fontSize: fa ? 36 : 50 }}>
                {fa ? (
                  <>
                    تسک بزن، <em>کمتر پرداخت کن.</em>
                  </>
                ) : (
                  <>
                    Do tasks, <em>pay less.</em>
                  </>
                )}
              </h2>
              <p style={{ marginTop: 14, fontSize: 14.5, lineHeight: 1.75, color: 'var(--vg-ink-2)' }}>
                {fa
                  ? 'باکس‌های جایزه را باز کن، عضو کانال و گروه شو یا در اپ‌های همکار ثبت‌نام کن تا اشتراک Gemini ۶ماهه، کد تخفیف ۵۰٪ یا موجودی رایگان کیف پول بگیری.'
                  : 'Open reward boxes, join our Telegram channels, or sign up on partner apps to unlock free 6-month Gemini, 50% off tickets, and instant wallet credit.'}
              </p>
              <button
                type="button"
                onClick={() => onEnterApp('tasks')}
                className="vgs-btn-accent"
                style={{ marginTop: 22, height: 46, borderRadius: 999, padding: '0 22px', fontSize: 14, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                {fa ? 'مشاهده همه باکس‌ها و تسک‌ها' : 'Explore boxes & tasks'}
                <Arrow size={15} />
              </button>
            </div>

            <div style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 12 }}>
              {quests[0] && <QuestCard q={quests[0]} onOpen={() => onOpenQuest(quests[0]!)} />}
              {tasks.slice(0, 2).map((tk) => (
                <TaskCard key={tk.id} task={tk} onOpen={() => onOpenTask(tk)} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3 Payment Method Cards */}
      <section style={{ padding: '0 0 80px' }}>
        <div className="vgs-container">
          <div className="vgs-grid-3">
            {[
              {
                icon: Wallet,
                color: 'var(--vg-accent)',
                title: fa ? 'کیف پول یکپارچه ویگاس' : 'Unified Vigas Wallet',
                desc: fa
                  ? 'یک بار شارژ کن و با یک کلیک هر اشتراک یا اعتبار API را بدون کارمزد بخر.'
                  : 'Top up once and buy any AI subscription or API credit in one tap.',
              },
              {
                icon: CreditCard,
                color: 'var(--vg-gold)',
                title: fa ? 'کارت به کارت هوشمند (تومان)' : 'Card-to-Card (Iranian Toman)',
                desc: fa
                  ? 'مبلغ یکتای اختصاصی با تایمر ۱۵ دقیقه‌ای برای تشخیص سریع و بدون معطلی.'
                  : 'Unique trailing-digit Toman invoice with instant matching & verification.',
              },
              {
                icon: QrCode,
                color: 'var(--vg-mint)',
                title: fa ? 'رمزارز · AvexPay · OxaPay · Stars' : 'Crypto · AvexPay · OxaPay · Stars',
                desc: fa
                  ? 'تتر TRC20/BEP20، تون، ترون و تلگرام استارز با تسویه خودکار و کارمزد صفر.'
                  : 'USDT TRC20/BEP20, TON, TRX, AvexPay, OxaPay and Telegram Stars.',
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} style={{ borderRadius: 22, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 22 }}>
                  <Icon size={22} color={item.color} />
                  <div style={{ marginTop: 14, fontSize: 16, fontWeight: 800 }}>{item.title}</div>
                  <p style={{ marginTop: 6, fontSize: 13, lineHeight: 1.65, color: 'var(--vg-ink-2)' }}>{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Radial-Glow CTA */}
      <section style={{ padding: '0 0 80px' }}>
        <div className="vgs-container">
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 32,
              border: '1px solid var(--vg-line-strong)',
              background: '#0d0a08',
              color: '#ffffff',
              padding: '56px 28px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'radial-gradient(60% 90% at 50% 115%, rgba(255,91,31,0.5), transparent 72%)',
                pointerEvents: 'none',
              }}
            />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <h2 className="vgs-display" style={{ fontSize: fa ? 'clamp(30px, 4.5vw, 48px)' : 'clamp(40px, 5vw, 62px)' }}>
                {fa ? (
                  <>
                    آماده شروع در <em>ویگاس استور؟</em>
                  </>
                ) : (
                  <>
                    Ready for <em>Vigas Store?</em>
                  </>
                )}
              </h2>
              <p style={{ marginTop: 12, fontSize: 14.5, color: 'rgba(255,255,255,0.68)' }}>
                {fa
                  ? 'هم در وب (shop.vigas.app) و هم در مینی‌اپ تلگرام همیشه همراه شما.'
                  : 'Available on web (shop.vigas.app) and inside Telegram Mini App.'}
              </p>
              <div style={{ marginTop: 26, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => onEnterApp('store')}
                  className="vgs-btn-accent"
                  style={{ height: 50, borderRadius: 999, padding: '0 28px', fontSize: 14.5, fontWeight: 800 }}
                >
                  {fa ? 'ورود به فروشگاه وب' : 'Open Web Store'}
                </button>
                <a
                  href="/tg-shop"
                  style={{
                    height: 50,
                    borderRadius: 999,
                    padding: '0 24px',
                    fontSize: 14,
                    fontWeight: 700,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'rgba(255,255,255,0.06)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    color: '#fff',
                  }}
                >
                  <Send size={15} color="#2aabee" />
                  {fa ? 'باز کردن در تلگرام' : 'Launch Telegram Mini App'}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--vg-line)', padding: '26px 0' }}>
        <div className="vgs-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <Logo sub={fa ? 'استور' : 'Store'} />
          <div style={{ display: 'flex', gap: 18, fontSize: 12.5, color: 'var(--vg-ink-3)' }}>
            <a href="https://vigas.app">vigas.app</a>
            <a href="https://vigas.app/api">API</a>
            <a href="/tg-shop">Telegram Mini App</a>
            <span>© 2026 Vigas</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ─────────────────────────── WEB APP WORKSPACE ─────────────────────────── */

function WebAppView({
  tab,
  selectedProduct,
  onGo,
  onBackToLanding,
  onOpenTask,
  onOpenQuest,
  onOpenRedeem,
}: {
  tab: AppTab;
  selectedProduct: StoreProduct | null;
  onGo: (tab: AppTab, p?: StoreProduct | null) => void;
  onBackToLanding: () => void;
  onOpenTask: (t: ShopFigmaTaskDef) => void;
  onOpenQuest: (q: ShopQuestDef) => void;
  onOpenRedeem: () => void;
}) {
  const { lang, setLang, theme, setTheme, balanceUsd, rate, tasks, taskStates, user } = useShopStore();
  const fa = lang === 'fa';
  const pendingTasks = tasks.filter((tk) => taskStates[tk.id]?.status !== 'done').length;

  const navItems: { id: AppTab; label: string; icon: typeof Store; badge?: number }[] = [
    { id: 'store', label: fa ? 'فروشگاه' : 'Store', icon: Store },
    { id: 'tasks', label: fa ? 'تسک‌ها و باکس' : 'Tasks & Boxes', icon: ListChecks, badge: pendingTasks },
    { id: 'orders', label: fa ? 'سفارش‌ها' : 'Orders', icon: Package },
    { id: 'wallet', label: fa ? 'کیف پول' : 'Wallet', icon: Wallet },
    { id: 'profile', label: fa ? 'پروفایل' : 'Profile', icon: User },
  ];

  return (
    <div className="vgs-app-shell">
      {/* Desktop Sidebar */}
      <aside className="vgs-sidebar">
        <button type="button" onClick={onBackToLanding} style={{ textAlign: 'start', padding: '4px 6px' }}>
          <Logo sub={fa ? 'استور' : 'Store'} />
        </button>

        <nav style={{ marginTop: 24, display: 'grid', gap: 4 }}>
          {navItems.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id && !selectedProduct;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onGo(n.id, null)}
                className={`vgs-side-btn ${active ? 'is-active' : ''}`}
              >
                <Icon size={17} />
                <span style={{ flex: 1, textAlign: 'start' }}>{n.label}</span>
                {n.badge ? (
                  <span
                    className="vgs-mono"
                    style={{
                      borderRadius: 999,
                      background: 'var(--vg-accent)',
                      color: '#fff',
                      padding: '1px 7px',
                      fontSize: 10.5,
                      fontWeight: 800,
                    }}
                  >
                    {formatNum(n.badge, lang)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Dark Glowing Wallet Mini-Card */}
        <div
          style={{
            marginTop: 'auto',
            borderRadius: 20,
            background: '#0d0a08',
            color: '#fff',
            padding: 16,
            border: '1px solid var(--vg-line-strong)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              bottom: -55,
              insetInlineEnd: -30,
              width: 140,
              height: 140,
              borderRadius: 999,
              background: 'radial-gradient(closest-side,#ff5b1f,transparent)',
              opacity: 0.65,
              pointerEvents: 'none',
            }}
          />
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.58)' }}>{fa ? 'موجودی کیف پول' : 'Wallet balance'}</div>
          <div className="vgs-num" style={{ marginTop: 4, fontSize: 22, fontWeight: 900 }}>
            {formatMoney(balanceUsd, lang, { short: true, rate })}
            {fa && <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.55)', marginInlineStart: 4 }}>تومان</span>}
          </div>
          <button
            type="button"
            onClick={() => onGo('wallet', null)}
            className="vgs-btn-accent"
            style={{ marginTop: 12, width: '100%', height: 34, borderRadius: 999, fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Plus size={13} />
            {fa ? 'شارژ سریع' : 'Top up'}
          </button>
        </div>

        <a
          href="https://vigas.app"
          style={{ marginTop: 12, fontSize: 12, color: 'var(--vg-ink-3)', padding: '6px 8px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          ← {fa ? 'بازگشت به vigas.app' : 'Back to vigas.app'}
        </a>
      </aside>

      {/* Main Column */}
      <div style={{ minWidth: 0 }}>
        <header className="vgs-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={onBackToLanding}
              style={{ fontSize: 13, fontWeight: 700, color: 'var(--vg-ink-2)' }}
            >
              {fa ? 'صفحه اصلی' : 'Overview'}
            </button>
            <span style={{ color: 'var(--vg-ink-3)' }}>/</span>
            <strong style={{ fontSize: 14 }}>
              {selectedProduct ? tr(selectedProduct.name, lang) : navItems.find((n) => n.id === tab)?.label}
            </strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <Segmented
              value={lang}
              onChange={setLang}
              options={[
                { v: 'fa', label: 'فا' },
                { v: 'en', label: 'EN' },
              ]}
            />

            <button
              type="button"
              onClick={() => onGo('wallet', null)}
              className="vgs-hide-sm"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                height: 34,
                borderRadius: 999,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                padding: '0 12px',
                fontSize: 12.5,
                fontWeight: 800,
              }}
            >
              <Wallet size={13} color="var(--vg-accent)" />
              <span className="vgs-num">{formatMoney(balanceUsd, lang, { short: true, rate })}</span>
            </button>

            <button
              type="button"
              onClick={() => onGo('profile', null)}
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                background: 'linear-gradient(145deg,#ff8a3d,#ff5b1f)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 900,
                display: 'grid',
                placeItems: 'center',
              }}
              title={user?.firstName || 'Vigas'}
            >
              {(user?.firstName || 'V').slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>

        <main className="vgs-app-main">
          {selectedProduct ? (
            <ProductPage p={selectedProduct} onGo={onGo} />
          ) : tab === 'store' ? (
            <StorePage onGo={onGo} />
          ) : tab === 'tasks' ? (
            <TasksPage onOpenTask={onOpenTask} onOpenQuest={onOpenQuest} />
          ) : tab === 'orders' ? (
            <OrdersPage />
          ) : tab === 'wallet' ? (
            <WalletPage onOpenRedeem={onOpenRedeem} />
          ) : (
            <ProfilePage />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="vgs-mobile-bar">
        {navItems.map((n) => {
          const Icon = n.icon;
          const active = tab === n.id && !selectedProduct;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => onGo(n.id, null)}
              className={`vgs-mini-tab ${active ? 'is-active' : ''}`}
            >
              <Icon size={18} />
              <span>{n.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function ProductCard({ p, onOpen }: { p: StoreProduct; onOpen: () => void }) {
  const { lang } = useShopStore();
  const pl = p.plans[0];
  return (
    <button type="button" onClick={onOpen} className="vgs-card">
      <ProductArt p={p} size="md" />
      <div style={{ padding: '12px 4px 4px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={{ fontSize: 14.5, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {tr(p.name, lang)}
          </span>
          <Badge type={p.badge} />
        </div>
        <div style={{ marginTop: 3, fontSize: 12, color: 'var(--vg-ink-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {tr(p.tagline, lang)}
        </div>
        <div style={{ marginTop: 'auto', paddingTop: 12, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          {pl && <Price usd={pl.usd} was={pl.was} short style={{ fontSize: 15.5, fontWeight: 900 }} />}
          <Rating value={p.rating} />
        </div>
      </div>
    </button>
  );
}

function StorePage({ onGo }: { onGo: (tab: AppTab, p?: StoreProduct | null) => void }) {
  const { lang, products, byId, tasks, taskStates } = useShopStore();
  const fa = lang === 'fa';
  const [cat, setCat] = useState<StoreCat>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'popular' | 'cheap' | 'high'>('popular');

  const vigasApi = byId('vigas-api') ?? products[0];
  const chatgpt = byId('chatgpt') ?? products[1];
  const todoCount = tasks.filter((tk) => taskStates[tk.id]?.status !== 'done').length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (cat !== 'all' && p.cat !== cat) return false;
      if (!q) return true;
      return (
        p.name.en.toLowerCase().includes(q) ||
        p.name.fa.toLowerCase().includes(q) ||
        p.tagline.en.toLowerCase().includes(q) ||
        p.tagline.fa.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === 'cheap') return (a.plans[0]?.usd ?? 0) - (b.plans[0]?.usd ?? 0);
      if (sort === 'high') return (b.plans[0]?.usd ?? 0) - (a.plans[0]?.usd ?? 0);
      return b.sold - a.sold;
    });
  }, [cat, products, query, sort]);

  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 22 }}>
      {/* Asymmetric Hero Bento */}
      <div className="vgs-bento-hero">
        {vigasApi && (
          <button
            type="button"
            onClick={() => onGo('store', vigasApi)}
            style={{
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 26,
              background: 'radial-gradient(120% 120% at 85% 110%,#ff5b1f 0%,#3a1306 42%,#0d0a08 75%)',
              color: '#fff',
              padding: 28,
              textAlign: 'start',
              border: '1px solid rgba(255,255,255,0.12)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: 220,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="vgs-mono" style={{ borderRadius: 999, background: 'rgba(63,214,139,0.2)', color: '#3fd68b', padding: '3px 10px', fontSize: 11, fontWeight: 800 }}>
                {fa ? '۰٪ کارمزد' : '0% MARKUP'}
              </span>
              <span className="vgs-mono" style={{ fontSize: 11, opacity: 0.65 }}>
                75+ MODELS
              </span>
            </div>
            <div>
              <h2 className="vgs-display" style={{ fontSize: fa ? 34 : 44, marginTop: 14 }}>
                {fa ? (
                  <>
                    یک کلید. <em>همه مدل‌ها.</em>
                  </>
                ) : (
                  <>
                    One key. <em>Every mind.</em>
                  </>
                )}
              </h2>
              <p style={{ marginTop: 8, fontSize: 13.5, opacity: 0.8 }}>
                {fa ? 'شارژ آنی اعتبار API ویگاس از ۵ دلار · سازگار با OpenAI SDK' : 'Instant Vigas API credit from $5 · OpenAI SDK compatible'}
              </p>
            </div>
          </button>
        )}

        <div style={{ display: 'grid', gap: 14 }}>
          {chatgpt && (
            <button
              type="button"
              onClick={() => onGo('store', chatgpt)}
              style={{
                borderRadius: 22,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                padding: 20,
                textAlign: 'start',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <span style={{ borderRadius: 999, background: 'rgba(255,91,31,0.16)', color: 'var(--vg-accent)', padding: '3px 9px', fontSize: 11, fontWeight: 800 }}>
                  −55%
                </span>
                <div style={{ marginTop: 8, fontSize: 18, fontWeight: 900 }}>ChatGPT Plus</div>
                <div style={{ fontSize: 12.5, color: 'var(--vg-ink-3)' }}>{fa ? 'فعال‌سازی روی اکانت شخصی' : 'On your own account'}</div>
              </div>
              <Price usd={chatgpt.plans[0]?.usd ?? 9} was={chatgpt.plans[0]?.was} short style={{ fontSize: 20, fontWeight: 900 }} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onGo('tasks', null)}
            style={{
              borderRadius: 22,
              border: '1px solid color-mix(in srgb, var(--vg-mint) 30%, transparent)',
              background: 'color-mix(in srgb, var(--vg-mint) 9%, var(--vg-surface))',
              padding: 20,
              textAlign: 'start',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--vg-mint)' }}>
                {fa ? `${formatNum(todoCount, lang)} تسک و باکس جایزه آماده` : `${todoCount} tasks & boxes waiting`}
              </div>
              <div style={{ marginTop: 4, fontSize: 12.5, color: 'var(--vg-ink-2)' }}>
                {fa ? 'اشتراک Gemini رایگان و کد تخفیف ۵۰٪ بگیر' : 'Unlock free Gemini Pro & 50% discount codes'}
              </div>
            </div>
            <Sparkles size={22} color="var(--vg-mint)" />
          </button>
        </div>
      </div>

      {/* Category, Search & Sort Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {STORE_CATS.map((c) => {
            const active = cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                style={{
                  borderRadius: 999,
                  padding: '8px 15px',
                  fontSize: 13,
                  fontWeight: active ? 800 : 600,
                  border: `1px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: active ? 'color-mix(in srgb, var(--vg-accent) 14%, transparent)' : 'var(--vg-surface)',
                  color: active ? 'var(--vg-accent)' : 'var(--vg-ink-2)',
                }}
              >
                {tr(c.label, lang)}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} color="var(--vg-ink-3)" style={{ position: 'absolute', top: '50%', insetInlineStart: 12, transform: 'translateY(-50%)' }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={fa ? 'جستجوی محصول...' : 'Search products…'}
              style={{
                height: 38,
                width: 220,
                borderRadius: 999,
                border: '1px solid var(--vg-line-strong)',
                background: 'var(--vg-surface)',
                paddingInlineStart: 34,
                paddingInlineEnd: 14,
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>

          <Segmented
            value={sort}
            onChange={setSort}
            options={[
              { v: 'popular', label: fa ? 'محبوب' : 'Popular' },
              { v: 'cheap', label: fa ? 'ارزان‌ترین' : 'Low' },
              { v: 'high', label: fa ? 'گران‌ترین' : 'High' },
            ]}
          />
        </div>
      </div>

      {/* Product Grid */}
      <div className="vgs-grid-4">
        {filtered.map((p) => (
          <ProductCard key={p.id} p={p} onOpen={() => onGo('store', p)} />
        ))}
      </div>
    </div>
  );
}

function ProductPage({ p, onGo }: { p: StoreProduct; onGo: (tab: AppTab, p?: StoreProduct | null) => void }) {
  const { lang, products, rate } = useShopStore();
  const fa = lang === 'fa';
  const [pi, setPi] = useState(0);
  const [qty, setQty] = useState(1);
  const [checkout, setCheckout] = useState(false);

  const plan = p.plans[pi] ?? p.plans[0];
  const related = useMemo(() => products.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 4), [p.cat, p.id, products]);
  const BackIcon = fa ? ChevronRight : ChevronLeft;

  if (!plan) return null;

  return (
    <div className="vgs-anim-fade">
      <button
        type="button"
        onClick={() => onGo('store', null)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--vg-ink-2)', marginBottom: 18 }}
      >
        <BackIcon size={15} />
        {fa ? 'بازگشت به فروشگاه' : 'Back to catalog'}
      </button>

      <div className="vgs-pdp-grid">
        {/* Left: Art, Details & Trust */}
        <div>
          <ProductArt p={p} size="lg" />
          <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h1 style={{ fontSize: 28, fontWeight: 900, margin: 0 }}>{tr(p.name, lang)}</h1>
              <p style={{ marginTop: 4, fontSize: 14, color: 'var(--vg-ink-2)' }}>{tr(p.tagline, lang)}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Badge type={p.badge} />
              <span style={{ borderRadius: 999, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: '5px 11px', fontSize: 11.5, fontWeight: 700, color: 'var(--vg-mint)' }}>
                {tr(p.warranty, lang)}
              </span>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <Rating value={p.rating} sold={p.sold} />
          </div>

          <p style={{ marginTop: 14, fontSize: 14, lineHeight: 1.8, color: 'var(--vg-ink-2)' }}>{tr(p.description, lang)}</p>

          <div style={{ marginTop: 24 }}>
            <div className="vgs-kicker" style={{ marginBottom: 10 }}>
              {fa ? 'چه چیزی دریافت می‌کنید' : 'What you get'}
            </div>
            <div className="vgs-grid-2" style={{ gap: 10 }}>
              {p.features[lang].map((f, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    borderRadius: 14,
                    border: '1px solid var(--vg-line)',
                    background: 'var(--vg-surface)',
                    padding: '12px 14px',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <span style={{ width: 20, height: 20, borderRadius: 99, background: 'rgba(63,214,139,0.16)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    <Check size={12} color="var(--vg-mint)" strokeWidth={3} />
                  </span>
                  {f}
                </div>
              ))}
            </div>
          </div>

          <div className="vgs-grid-3" style={{ marginTop: 16, gap: 10 }}>
            {[
              [Zap, fa ? 'تحویل آنی' : 'Instant delivery'],
              [ShieldCheck, fa ? 'پرداخت امن' : 'Secure checkout'],
              [Headphones, fa ? 'پشتیبانی ۲۴/۷' : '24/7 support'],
            ].map(([IconComp, lbl], i) => {
              const Icon = IconComp as typeof Zap;
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    borderRadius: 14,
                    border: '1px solid var(--vg-line)',
                    background: 'var(--vg-surface)',
                    padding: '12px 14px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: 'var(--vg-ink-2)',
                  }}
                >
                  <Icon size={15} color="var(--vg-accent)" />
                  {lbl as string}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Sticky Plan & Checkout Box */}
        <div
          style={{
            position: 'sticky',
            top: 84,
            borderRadius: 26,
            border: '1px solid var(--vg-line-strong)',
            background: 'var(--vg-surface)',
            padding: 22,
          }}
        >
          {checkout ? (
            <Checkout
              mode="order"
              product={p}
              plan={plan}
              qty={qty}
              usd={plan.usd * qty}
              onClose={() => setCheckout(false)}
              onViewOrders={() => onGo('orders', null)}
            />
          ) : (
            <>
              <div className="vgs-kicker" style={{ marginBottom: 12 }}>
                {fa ? 'انتخاب پلن' : 'Choose a plan'}
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {p.plans.map((pl, idx) => {
                  const active = pi === idx;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setPi(idx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        width: '100%',
                        borderRadius: 16,
                        border: `1px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                        background: active ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                        padding: 14,
                        textAlign: 'start',
                        boxShadow: active ? '0 0 0 3px var(--vg-glow)' : 'none',
                      }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 99,
                          border: `2px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line-strong)'}`,
                          background: active ? 'var(--vg-accent)' : 'transparent',
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        {active && <span style={{ width: 6, height: 6, borderRadius: 99, background: '#fff' }} />}
                      </span>
                      <span style={{ flex: 1 }}>
                        <span style={{ display: 'block', fontSize: 14, fontWeight: 800 }}>{tr(pl.label, lang)}</span>
                        <span style={{ display: 'block', fontSize: 11.5, color: 'var(--vg-ink-3)' }}>{tr(pl.note, lang)}</span>
                      </span>
                      <span style={{ textAlign: 'end' }}>
                        <Price usd={pl.usd} was={pl.was} short style={{ fontSize: 14.5, fontWeight: 800 }} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 16,
                  border: '1px solid var(--vg-line)',
                  background: 'var(--vg-bg)',
                  padding: '12px 14px',
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>{fa ? 'تعداد' : 'Quantity'}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                    {formatNum(Math.min(p.stock, 999), lang)} {fa ? 'موجود' : 'in stock'}
                  </div>
                </div>
                <Stepper value={qty} onChange={setQty} max={Math.min(10, p.stock)} />
              </div>

              <div style={{ marginTop: 20, marginBottom: 12, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, color: 'var(--vg-ink-2)' }}>{fa ? 'مبلغ کل' : 'Total'}</span>
                <Price usd={plan.usd * qty} style={{ fontSize: 24, fontWeight: 900 }} />
              </div>

              <button
                type="button"
                onClick={() => setCheckout(true)}
                className="vgs-btn-accent"
                style={{ width: '100%', height: 52, borderRadius: 999, fontSize: 15, fontWeight: 800 }}
              >
                {fa ? 'خرید با' : 'Buy for'} {formatMoney(plan.usd * qty, lang, { rate })}
              </button>

              <p style={{ marginTop: 12, textAlign: 'center', fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                {fa ? 'کیف پول · کارت به کارت · تتر · تون · AvexPay' : 'Wallet · USDT · TON · TRX · AvexPay'}
              </p>
            </>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: 48 }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>{fa ? 'شاید این‌ها را هم بخواهید' : 'You may also like'}</h3>
          <div className="vgs-grid-4">
            {related.map((x) => (
              <ProductCard key={x.id} p={x} onOpen={() => onGo('store', x)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TasksPage({ onOpenTask, onOpenQuest }: { onOpenTask: (t: ShopFigmaTaskDef) => void; onOpenQuest: (q: ShopQuestDef) => void }) {
  const { lang, tasks, taskStates, quests } = useShopStore();
  const fa = lang === 'fa';
  const [f, setF] = useState<'all' | 'todo' | 'done'>('todo');
  const list = filterShopTasks(f, tasks, taskStates);

  return (
    <div className="vgs-anim-fade">
      <h2 className="vgs-display" style={{ fontSize: fa ? 40 : 54 }}>
        {fa ? (
          <>
            تسک بزن، <em>پاداش بگیر.</em>
          </>
        ) : (
          <>
            Do tasks, <em>get paid.</em>
          </>
        )}
      </h2>

      <div style={{ marginTop: 28 }}>
        <h3 style={{ fontSize: 18, fontWeight: 800 }}>{fa ? 'باکس‌های جایزه' : 'Reward boxes'}</h3>
        <p style={{ marginTop: 4, fontSize: 13, color: 'var(--vg-ink-3)' }}>
          {fa ? 'باکس را باز کن، تسک‌های داخلش را انجام بده و با تأیید نهایی جایزه بگیر.' : 'Open a box, finish the tasks inside, then confirm to claim the prize.'}
        </p>
        <div className="vgs-grid-3" style={{ marginTop: 14 }}>
          {quests.map((q) => (
            <QuestCard key={q.id} q={q} onOpen={() => onOpenQuest(q)} />
          ))}
        </div>
      </div>

      <div className="vgs-tasks-split" style={{ marginTop: 32 }}>
        <div>
          <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>{fa ? 'تسک‌های تکی' : 'Single tasks'}</h3>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <TaskFilters value={f} onChange={setF} />
            <span className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
              {formatNum(list.length, lang)} {fa ? 'تسک' : 'tasks'}
            </span>
          </div>
          <div className="vgs-grid-2" style={{ gap: 12 }}>
            {list.map((tk) => (
              <TaskCard key={tk.id} task={tk} onOpen={() => onOpenTask(tk)} />
            ))}
          </div>
          {list.length === 0 && (
            <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--vg-ink-3)' }}>
              {fa ? 'همه تسک‌ها انجام شده 🎉' : 'All caught up 🎉'}
            </div>
          )}
        </div>

        <div style={{ position: 'sticky', top: 84, display: 'grid', gap: 12 }}>
          <TasksSummary />
          <DailyCheckin />
          <div style={{ borderRadius: 18, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 16, fontSize: 12.5, lineHeight: 1.75, color: 'var(--vg-ink-2)' }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--vg-ink)', marginBottom: 4 }}>
              {fa ? 'تأیید چطور انجام می‌شود؟' : 'How verification works'}
            </div>
            {fa
              ? 'تسک‌های کانال و گروه فوراً توسط ربات بررسی می‌شوند. ثبت‌نام در اپ‌ها با ایمیل شما و حداکثر تا ۲۴ ساعت با همکار تطبیق داده می‌شود.'
              : 'Channel and group tasks are checked instantly by our bot. App sign-ups are matched by email with the partner within 24 hours.'}
          </div>
        </div>
      </div>
    </div>
  );
}

function OrdersPage() {
  const { orders, lang } = useShopStore();
  const fa = lang === 'fa';
  const [f, setF] = useState<'all' | 'delivered' | 'processing'>('all');
  const list = orders.filter((o) => f === 'all' || (f === 'delivered' ? o.status === 'delivered' : o.status !== 'delivered'));

  return (
    <div className="vgs-anim-fade">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <h2 className="vgs-display" style={{ fontSize: fa ? 40 : 54 }}>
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
        <Segmented
          value={f}
          onChange={setF}
          options={[
            { v: 'all', label: fa ? 'همه' : 'All' },
            { v: 'delivered', label: fa ? 'تحویل‌شده' : 'Delivered' },
            { v: 'processing', label: fa ? 'در حال انجام' : 'Processing' },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <div style={{ marginTop: 28, borderRadius: 22, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 48, textAlign: 'center', color: 'var(--vg-ink-3)' }}>
          {fa ? 'هنوز سفارشی ثبت نکرده‌اید.' : 'No orders yet.'}
        </div>
      ) : (
        <div className="vgs-grid-2" style={{ marginTop: 24, gap: 14 }}>
          {list.map((o) => (
            <OrderRow key={o.id} o={o} />
          ))}
        </div>
      )}
    </div>
  );
}

function WalletPage({ onOpenRedeem }: { onOpenRedeem: () => void }) {
  const { lang, balanceUsd, rate } = useShopStore();
  const fa = lang === 'fa';
  const [amt, setAmt] = useState<number>(25);
  const [pay, setPay] = useState(false);

  return (
    <div className="vgs-anim-fade vgs-wallet-split">
      <div>
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: 28,
            border: '1px solid var(--vg-line-strong)',
            background: '#0d0a08',
            color: '#fff',
            padding: 28,
          }}
        >
          <div
            style={{
              position: 'absolute',
              bottom: -140,
              insetInlineEnd: -50,
              width: 380,
              height: 380,
              borderRadius: 999,
              background: 'radial-gradient(closest-side,#ff5b1f,transparent)',
              opacity: 0.7,
              pointerEvents: 'none',
            }}
          />
          <div className="vgs-grid-bg" style={{ position: 'absolute', inset: 0, opacity: 0.25 }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Logo />
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={onOpenRedeem}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.18)',
                    background: 'rgba(255,255,255,0.08)',
                    color: '#fff',
                    padding: '5px 12px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Gift size={12} />
                  {fa ? 'کد هدیه' : 'Redeem'}
                </button>
                <span className="vgs-mono" style={{ borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.06)', padding: '5px 10px', fontSize: 10.5 }}>
                  {fa ? 'IRT · تومان' : 'USD'}
                </span>
              </div>
            </div>
            <div style={{ marginTop: 34, fontSize: 13, color: 'rgba(255,255,255,0.58)' }}>{fa ? 'موجودی قابل استفاده' : 'Available balance'}</div>
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="vgs-num" style={{ fontSize: 48, fontWeight: 900, lineHeight: 1 }}>
                {formatMoney(balanceUsd, lang, { short: true, rate })}
              </span>
              {fa && <span style={{ fontSize: 15, color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>تومان</span>}
            </div>
            <div className="vgs-mono" style={{ marginTop: 10, fontSize: 12, color: '#3fd68b' }}>
              {fa ? `≈ ${formatMoney(balanceUsd, 'en', { rate })} · بدون کارمزد` : `≈ ${formatMoney(balanceUsd, 'fa', { rate })} · $0 fee`}
            </div>
          </div>
        </div>

        <h3 style={{ marginTop: 28, marginBottom: 12, fontSize: 16, fontWeight: 800 }}>{fa ? 'کدهای تخفیف من' : 'My discount codes'}</h3>
        <CouponList />

        <h3 style={{ marginTop: 28, marginBottom: 12, fontSize: 16, fontWeight: 800 }}>{fa ? 'تراکنش‌ها' : 'Activity'}</h3>
        <TxnList />
      </div>

      <div style={{ position: 'sticky', top: 84, borderRadius: 26, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-surface)', padding: 22 }}>
        {pay ? (
          <Checkout mode="topup" usd={amt} onClose={() => setPay(false)} />
        ) : (
          <>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{fa ? 'شارژ کیف پول' : 'Top up wallet'}</div>
            <p style={{ marginTop: 4, fontSize: 12.5, color: 'var(--vg-ink-3)' }}>
              {fa ? 'کارت به کارت، ارز دیجیتال یا AvexPay · بدون کارمزد' : 'Crypto or AvexPay gateway · zero fees'}
            </p>
            <div className="vgs-grid-2" style={{ marginTop: 18, gap: 8 }}>
              {TOPUP_PRESETS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmt(v)}
                  style={{
                    borderRadius: 14,
                    border: `1px solid ${amt === v ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                    background: amt === v ? 'color-mix(in srgb, var(--vg-accent) 12%, var(--vg-bg))' : 'var(--vg-bg)',
                    padding: '13px 10px',
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  <Price usd={v} short />
                </button>
              ))}
            </div>
            <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid var(--vg-line)', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, color: 'var(--vg-ink-2)' }}>{fa ? 'مبلغ پرداختی' : 'You pay'}</span>
              <Price usd={amt} style={{ fontSize: 22, fontWeight: 900 }} />
            </div>
            <button
              type="button"
              onClick={() => setPay(true)}
              className="vgs-btn-accent"
              style={{ marginTop: 14, width: '100%', height: 48, borderRadius: 999, fontSize: 14.5, fontWeight: 800 }}
            >
              {fa ? 'ادامه' : 'Continue'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ProfilePage() {
  const { lang, user, referralBotLink, referralWebLink, settings } = useShopStore();
  const fa = lang === 'fa';
  return (
    <div className="vgs-anim-fade" style={{ maxWidth: 680, display: 'grid', gap: 16 }}>
      <h2 className="vgs-display" style={{ fontSize: fa ? 38 : 50 }}>
        {fa ? (
          <>
            حساب <em>کاربری</em>
          </>
        ) : (
          <>
            Your <em>profile</em>
          </>
        )}
      </h2>

      <div style={{ borderRadius: 22, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: 'linear-gradient(145deg,#ff8a3d,#ff5b1f)',
            color: '#fff',
            fontSize: 22,
            fontWeight: 900,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {(user?.firstName || 'V').slice(0, 1).toUpperCase()}
        </div>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{user?.firstName || (fa ? 'کاربر ویگاس' : 'Vigas Member')}</div>
          <div className="vgs-mono" style={{ fontSize: 12, color: 'var(--vg-ink-3)' }}>
            {user?.tgUsername ? `@${user.tgUsername}` : user?.email || `Ref: ${user?.refCode || 'VG'}`}
          </div>
        </div>
      </div>

      <div style={{ borderRadius: 22, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 20, display: 'grid', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 800 }}>
          {fa ? `دعوت از دوستان (${settings.referralPct}٪ کمیسیون دائمی)` : `Invite friends (${settings.referralPct}% lifetime commission)`}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 14, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: '10px 12px' }}>
          <span className="vgs-mono" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {referralWebLink}
          </span>
          <CopyButton text={referralWebLink} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 14, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: '10px 12px' }}>
          <span className="vgs-mono" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {referralBotLink}
          </span>
          <CopyButton text={referralBotLink} label={fa ? 'لینک تلگرام' : 'TG link'} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <a
          href="/tg-shop"
          className="vgs-btn-ghost"
          style={{ height: 44, borderRadius: 999, padding: '0 18px', fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 7 }}
        >
          <Send size={14} color="#2aabee" />
          {fa ? 'باز کردن نسخه مینی‌اپ تلگرام' : 'Open Telegram Mini App'}
        </a>
        <a
          href={`https://t.me/${settings.supportUsername || 'VigasSupport'}`}
          target="_blank"
          rel="noopener noreferrer"
          className="vgs-btn-ghost"
          style={{ height: 44, borderRadius: 999, padding: '0 18px', fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 7 }}
        >
          <Headphones size={14} color="var(--vg-accent)" />
          {fa ? 'پشتیبانی تلگرام ۲۴/۷' : '24/7 Telegram Support'}
        </a>
      </div>
    </div>
  );
}
