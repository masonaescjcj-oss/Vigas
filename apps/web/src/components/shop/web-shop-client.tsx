'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Gift,
  Headphones,
  Link2,
  ListChecks,
  Moon,
  Package,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Ticket,
  User,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { ShopCatalogData } from '@vigas/db';
import './vigas-store.css';
import { CATS, CRYPTO, money, num, tr, type Cat, type Product, type Quest, type Task } from './shop-data';
import { StoreProvider, useStore } from './shop-store';
import Checkout from './shop-checkout';
import { Badge, CopyButton, Logo, PostPurchaseDeliverableCard, Price, ProductArt, Rating, Segmented, Stepper, VigasMark } from './shop-ui';
import { CouponList, DailyCheckin, QuestCard, QuestDetail, RewardPill, TaskCard, TaskDetail, TaskFilters, TasksSummary, filterTasks } from './shop-tasks';
import { OrderRow, ProfileTab, TOPUP_PRESETS, TxnList } from './tg-shop-app';

type Page = 'store' | 'tasks' | 'orders' | 'wallet' | 'profile';
type Route = { at: 'landing' } | { at: 'app'; page: Page; product?: Product };

export function WebShopClient({
  initialCatalog,
  initialProductSlug,
}: {
  initialCatalog: ShopCatalogData;
  initialProductSlug?: string;
}) {
  return (
    <StoreProvider initialCatalog={initialCatalog}>
      <WebStore initialProductSlug={initialProductSlug} />
    </StoreProvider>
  );
}

function WebStore({ initialProductSlug }: { initialProductSlug?: string }) {
  const { lang, theme, products } = useStore();
  const initialProd = initialProductSlug ? products.find((p) => p.id === initialProductSlug) : undefined;
  const [route, setRoute] = useState<Route>(() =>
    initialProd ? { at: 'app', page: 'store', product: initialProd } : { at: 'landing' },
  );

  const syncUrl = (product?: Product) => {
    if (typeof window === 'undefined') return;
    const isShopSubdomain = window.location.hostname === 'shop.vigas.app';
    const nextPath = product
      ? isShopSubdomain
        ? `/p/${encodeURIComponent(product.id)}`
        : `/shop/p/${encodeURIComponent(product.id)}`
      : isShopSubdomain
        ? '/'
        : '/shop';
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath);
    }
  };

  useEffect(() => {
    if (initialProductSlug) return;
    const sp = new URLSearchParams(window.location.search);
    const slug = (sp.get('product') || sp.get('p') || '').trim().toLowerCase();
    if (!slug) return;
    const found = products.find((x) => x.id.toLowerCase() === slug);
    if (!found) return;
    const id = window.setTimeout(() => {
      setRoute({ at: 'app', page: 'store', product: found });
    }, 0);
    return () => window.clearTimeout(id);
  }, [initialProductSlug, products]);

  const go = (page: Page, product?: Product) => {
    setRoute({ at: 'app', page, product });
    syncUrl(product);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <div className="vg-store" data-theme={theme} dir={lang === 'fa' ? 'rtl' : 'ltr'} lang={lang}>
      <div className="relative min-h-screen w-full bg-bg text-ink">
        {route.at === 'landing' ? (
          <Landing go={go} />
        ) : (
          <WebApp
            key={route.page + (route.product?.id ?? '')}
            page={route.page}
            product={route.product}
            go={go}
            home={() => {
              setRoute({ at: 'landing' });
              syncUrl(undefined);
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    </div>
  );
}

/* ═════════════════════════ LANDING ═════════════════════════ */

function Landing({ go }: { go: (p: Page, product?: Product) => void }) {
  const { lang, setLang, theme, setTheme, t, products, taskList, questList, rate, settings } = useStore();
  const fa = lang === 'fa';
  const prodCountText = num(products.length, lang);
  const nav: { label: string; href?: string; isStore?: boolean }[] = fa
    ? [
        { label: 'مدل‌ها', href: 'https://vigas.app/models' },
        { label: 'بنچمارک', href: 'https://vigas.app/leaderboard' },
        { label: 'ابزارها', href: 'https://vigas.app/tools' },
        { label: 'اخبار', href: 'https://vigas.app/news' },
        { label: 'فروشگاه', isStore: true },
        { label: 'چت', href: 'https://vigas.app/chat' },
      ]
    : [
        { label: 'Models', href: 'https://vigas.app/models' },
        { label: 'Benchmarks', href: 'https://vigas.app/leaderboard' },
        { label: 'Tools', href: 'https://vigas.app/tools' },
        { label: 'News', href: 'https://vigas.app/news' },
        { label: 'Store', isStore: true },
        { label: 'Chat', href: 'https://vigas.app/chat' },
      ];
  const ticker = [
    ['LIVE', fa ? `${prodCountText} محصول واقعی با موجودی لحظه‌ای و تحویل خودکار` : `${prodCountText} live real products with instant automated delivery`],
    ['API', fa ? 'اعتبار API ویگاس · بدون کارمزد روی ۷۵+ مدل' : 'Vigas API credit · $0 markup on 75+ models'],
    ['AI', fa ? 'ChatGPT Plus، Claude API، CapCut Pro، Canva Pro و ElevenLabs' : 'ChatGPT Plus, Claude API, CapCut Pro, Canva Pro & ElevenLabs'],
    ['PAY', fa ? 'پرداخت با کیف پول، کارت به کارت و تتر (USDT / TON)' : 'Pay with Wallet, Card-to-card, USDT & TON'],
  ];
  const enter = t({ en: 'Enter the store', fa: 'ورود به فروشگاه' });

  const stepProducts = useMemo(() => {
    const picks: Product[] = [];
    const add = (p?: Product) => {
      if (p && !picks.some((x) => x.id === p.id)) picks.push(p);
    };
    add(products.find((x) => /claude/i.test(x.name.en)));
    add(products.find((x) => /chatgpt/i.test(x.name.en)));
    add(products.find((x) => x.id === 'vigas-api'));
    for (const p of products) {
      if (picks.length >= 3) break;
      add(p);
    }
    return picks.slice(0, 3);
  }, [products]);

  const previewQuest = questList[0] ?? null;
  const previewTasks = taskList.slice(0, 3);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
          <a href="https://vigas.app" className="shrink-0">
            <Logo />
          </a>
          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-ink-2 lg:flex">
            {nav.map((n) =>
              n.isStore ? (
                <button
                  key={n.label}
                  type="button"
                  onClick={() => go('store')}
                  className="relative text-ink after:absolute after:inset-x-0 after:-bottom-[22px] after:h-0.5 after:rounded-full after:bg-accent"
                >
                  {n.label}
                </button>
              ) : (
                <a key={n.label} href={n.href} className="hover:text-ink">
                  {n.label}
                </a>
              ),
            )}
          </nav>
          <div className="ms-auto flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="grid size-9 place-items-center rounded-full border border-line text-ink-2 hover:text-ink"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Segmented size="sm" value={lang} onChange={setLang} options={[{ v: 'en', label: 'EN' }, { v: 'fa', label: 'فا' }]} />
            <a href="https://vigas.app/signin" className="hidden px-2 text-[13px] font-semibold text-ink-2 hover:text-ink sm:inline-block">
              {t({ en: 'Sign in', fa: 'ورود' })}
            </a>
            <button type="button" onClick={() => go('store')} className="btn-accent h-9 rounded-full px-3.5 text-[12.5px] font-bold sm:px-4 sm:text-[13px]">
              {enter}
            </button>
          </div>
        </div>
        <div className="flex h-8 items-center overflow-hidden border-t border-line text-[11.5px]">
          <span className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-accent px-3 font-mono text-[10.5px] font-bold tracking-[0.14em] text-white">
            <span className="size-1.5 animate-pulse rounded-full bg-white" /> LIVE
          </span>
          <div className="flex-1 overflow-hidden" dir="ltr">
            <div className="anim-marquee flex w-max gap-10 ps-6">
              {[...ticker, ...ticker].map(([k, v], i) => (
                <span key={i} className="flex items-center gap-2 whitespace-nowrap text-ink-2" dir={fa ? 'rtl' : 'ltr'}>
                  <span className={`font-mono text-[10px] font-bold tracking-[0.12em] ${k === 'API' || k === 'AI' ? 'text-mint' : k === 'PAY' ? 'text-gold' : 'text-accent'}`}>{k}</span>
                  {v}
                </span>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="glow-orb pointer-events-none absolute end-[8%] top-10 size-[320px] opacity-80 lg:size-[520px]" />
        <div className="relative mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-10 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:px-8 lg:pb-16 lg:pt-16">
          <div>
            <div className="kicker flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-mint" />
              {fa ? `${prodCountText} محصول واقعی · تحویل آنی · کارت و کریپتو` : `${prodCountText} live products · instant delivery · card & crypto`}
            </div>
            <h1 className="display mt-5 text-[46px] sm:text-[68px] lg:text-[92px] rtl:text-[38px] rtl:sm:text-[52px] rtl:lg:text-[64px]">
              {fa ? (
                <>
                  هر ابزار هوش مصنوعی.
                  <br />
                  <em>یک کیف پول</em>، تحویل آنی.
                </>
              ) : (
                <>
                  Every AI tool.
                  <br />
                  <em>One wallet</em>, instant.
                </>
              )}
            </h1>
            <p className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-ink-2 sm:mt-6 sm:text-[17px]">
              {fa
                ? 'اشتراک ChatGPT و Claude، کلید API، اکانت‌های پریمیوم و سرویس‌های ابری — با موجودی واقعی، قیمت تومانی، پرداخت کارت به کارت یا تتر، و تحویل خودکار.'
                : 'ChatGPT & Claude subscriptions, API keys, premium apps and VPN — live inventory, paid with crypto or your Vigas wallet, delivered automatically.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
              <button type="button" onClick={() => go('store')} className="btn-accent flex h-12 items-center gap-2 rounded-full px-6 text-[14.5px] font-bold sm:text-[15px]">
                <Sparkles className="size-4" />
                {enter}
              </button>
              <button type="button" onClick={() => go('tasks')} className="flex h-12 items-center gap-2 rounded-full border border-line-strong bg-surface px-5 text-[14.5px] font-semibold sm:px-6 sm:text-[15px]">
                <ListChecks className="size-4 text-mint" />
                {t({ en: 'Earn with tasks', fa: 'کسب درآمد با تسک' })}
              </button>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 font-mono text-[11.5px] text-ink-3" dir="ltr">
              <span>{fa ? 'card-to-card · IRT' : 'wallet · USD'}</span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                {CRYPTO.map((c) => (
                  <span key={c.id} className="size-2 rounded-full" style={{ background: c.color }} />
                ))}
                USDT · TON · TRX
              </span>
              <span>·</span>
              <span className="text-mint">auto-delivery</span>
            </div>
          </div>
          <LiveDeals onOpen={(p) => go('store', p)} onAll={() => go('store')} />
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-line bg-surface/40">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 px-4 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-line lg:px-8 lg:rtl:divide-x-reverse">
          {[
            [prodCountText, '', { en: 'Products live', fa: 'محصول فعال و موجود' }],
            [fa ? '۲٫۴' : '2.4', fa ? 'ثانیه' : 's', { en: 'Avg delivery', fa: 'میانگین تحویل' }],
            [fa ? '۳۸' : '38', fa ? 'هزار' : 'K', { en: 'Orders delivered', fa: 'سفارش تحویل‌شده' }],
            [fa ? '۰' : '$0', '', { en: 'Fee on wallet pay', fa: 'کارمزد پرداخت با کیف پول' }],
          ].map(([v, u, l], i) => (
            <div key={i} className="border-b border-line px-4 py-6 sm:px-6 lg:border-b-0 lg:px-8 lg:py-8 lg:first:ps-0">
              <div className="display text-[40px] lg:text-[54px] rtl:text-[32px] rtl:lg:text-[40px]">
                {v as string}
                <em className="text-[0.7em]">{u as string}</em>
              </div>
              <div className="kicker mt-2">{tr(l as { en: string; fa: string }, lang)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1240px] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="kicker">§ {fa ? 'چطور کار می‌کند' : 'How it works'}</div>
        <h2 className="display mt-3 text-[40px] sm:text-[52px] lg:text-[60px] rtl:text-[32px] rtl:lg:text-[44px]">
          {fa ? (
            <>
              سه قدم تا <em>تحویل.</em>
            </>
          ) : (
            <>
              Three steps to <em>delivered.</em>
            </>
          )}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3 lg:mt-10">
          <StepCard
            n="01"
            title={t({ en: 'Pick a product', fa: 'محصول را انتخاب کن' })}
            body={t({
              en: `AI plans, API keys, creative apps and VPN — ${products.length} live items ready right now.`,
              fa: `اشتراک هوش مصنوعی، کلید API، اپلیکیشن‌های حرفه‌ای و VPN — ${prodCountText} محصول واقعی آماده تحویل.`,
            })}
          >
            <div className="relative h-full">
              {stepProducts.map((p, i) => (
                <div key={p.id} className="absolute left-1/2 top-1/2" style={{ transform: `translate(${-64 + (i - 1) * 46}px, -40px) rotate(${(i - 1) * 9}deg)`, zIndex: i === 1 ? 3 : 1 }}>
                  <ProductArt p={p} size="sm" className="h-20 w-32 rounded-xl shadow-xl ring-1 ring-line" />
                </div>
              ))}
            </div>
          </StepCard>
          <StepCard n="02" title={t({ en: 'Pay your way', fa: 'به روش خودت پرداخت کن' })} body={fa ? 'کیف پول، کارت به کارت با تطبیق خودکار، یا تتر و تون از طریق درگاه.' : 'Wallet in one tap, or USDT, TON and TRX through the crypto gateway.'}>
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4">
              {[
                [<Wallet key="w" className="size-4" />, t({ en: 'Vigas Wallet', fa: 'کیف پول ویگاس' }), true],
                ...(fa ? [[<CreditCard key="c" className="size-4" />, 'کارت به کارت', false]] : []),
                [<span key="k" className="size-3 rounded-full bg-[#26a17b]" />, 'USDT · TRC20', false],
              ].map(([ic, l, on], i) => (
                <div key={i} className={`flex w-full max-w-[224px] items-center gap-2.5 rounded-xl border px-3 py-2 text-[12.5px] font-semibold ${on ? 'border-accent bg-accent/10' : 'border-line bg-bg'}`}>
                  <span className={`grid size-7 place-items-center rounded-lg ${on ? 'bg-accent text-white' : 'bg-raised'}`}>{ic as React.ReactNode}</span>
                  {l as string}
                  <span className={`ms-auto size-3.5 rounded-full border-2 ${on ? 'border-accent bg-accent' : 'border-line-strong'}`} />
                </div>
              ))}
            </div>
          </StepCard>
          <StepCard n="03" title={t({ en: 'Get it instantly', fa: 'فوری تحویل بگیر' })} body={t({ en: 'Your code appears on screen, in Orders and in the Telegram bot.', fa: 'کد روی صفحه، در بخش سفارش‌ها و در ربات تلگرام تحویل داده می‌شود.' })}>
            <div className="flex h-full flex-col items-center justify-center">
              <span className="grid size-12 place-items-center rounded-full bg-mint text-bg anim-pop">
                <Check className="size-6" strokeWidth={3} />
              </span>
              <div dir="ltr" className="mt-4 rounded-lg border border-dashed border-line-strong bg-bg px-4 py-2 font-mono text-[13px] font-semibold">
                GPT-7KQ2-••••-••••
              </div>
            </div>
          </StepCard>
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-[1240px] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="kicker">§ {fa ? 'پرفروش‌ها' : 'Best sellers'}</div>
            <h2 className="display mt-3 text-[40px] sm:text-[52px] lg:text-[60px] rtl:text-[32px] rtl:lg:text-[44px]">
              {fa ? (
                <>
                  محبوب‌ترین‌ها، <em className="!text-accent">همین حالا.</em>
                </>
              ) : (
                <>
                  Most wanted. <em className="!text-accent">Right now.</em>
                </>
              )}
            </h2>
          </div>
          <button type="button" onClick={() => go('store')} className="flex items-center gap-1.5 rounded-full border border-line-strong px-5 py-2.5 text-[13.5px] font-semibold hover:bg-surface">
            {t({ en: 'Open full store', fa: 'مشاهده کل فروشگاه' })}
            <ArrowUpRight className="size-4 rtl:-scale-x-100" />
          </button>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {[...products]
            .sort((a, b) => b.sold - a.sold)
            .slice(0, 8)
            .map((p) => (
              <WebCard key={p.id} p={p} onOpen={() => go('store', p)} />
            ))}
        </div>
      </section>

      {/* Tasks */}
      <section className="mx-auto max-w-[1240px] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="relative grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[26px] border border-line bg-surface p-6 sm:p-8 lg:grid-cols-[1fr_560px] lg:gap-10 lg:rounded-[32px] lg:p-12">
          <div className="absolute -start-24 -top-24 size-80 rounded-full bg-[radial-gradient(closest-side,var(--vg-mint),transparent)] opacity-15" />
          <div className="relative">
            <div className="kicker flex items-center gap-2 !text-mint">
              <ListChecks className="size-3.5" />
              {fa ? 'تسک‌ها' : 'Tasks'}
            </div>
            <h2 className="display mt-4 text-[38px] sm:text-[48px] lg:text-[56px] rtl:text-[32px] rtl:lg:text-[42px]">
              {fa ? (
                <>
                  تسک بزن،
                  <br />
                  <em>خرید بعدی مهمان ما.</em>
                </>
              ) : (
                <>
                  Do tasks.
                  <br />
                  <em>Your next buy is on us.</em>
                </>
              )}
            </h2>
            <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-ink-2 sm:text-[15px]">
              {fa
                ? 'در کانال‌ها و گروه‌ها عضو شوید، اپ‌های همکار را نصب کنید و تأیید را بزنید. جایزه می‌تواند اعتبار کیف پول، کد تخفیف یا یک اشتراک کامل باشد — مثل Gemini شش‌ماهه از باکس‌های جایزه.'
                : 'Join channels, install partner apps and tap Verify. Prizes range from wallet credit and discount codes to full subscriptions — like 6 months of Gemini from a reward box.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-6">
              {[
                [num(taskList.length, lang), { en: 'live tasks', fa: 'تسک فعال' }],
                [money(taskList.reduce((a, b) => a + b.reward, 0), lang, { short: true, rate }), { en: 'to earn', fa: fa ? 'تومان قابل کسب' : 'to earn' }],
                [fa ? 'خودکار' : 'auto', { en: 'bot verification', fa: 'تأیید با ربات' }],
              ].map(([v, l], i) => (
                <div key={i}>
                  <div className="text-[22px] font-black">{v as string}</div>
                  <div className="text-[11.5px] text-ink-3">{tr(l as { en: string; fa: string }, lang)}</div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => go('tasks')} className="btn-accent mt-8 h-12 rounded-full px-6 text-[15px] font-bold">
              {t({ en: 'Start earning', fa: 'شروع کسب درآمد' })}
            </button>
          </div>
          <div className="relative grid grid-cols-1 items-center gap-4 sm:grid-cols-[230px_1fr]">
            {previewQuest && <QuestCard q={previewQuest} onOpen={() => go('tasks')} className="shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] sm:rotate-[-2deg]" />}
            <div className="min-w-0 space-y-2.5">
              {previewTasks.map((task) => (
                <TaskCard key={task.id} task={task} onOpen={() => go('tasks')} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Payments */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="kicker">§ {fa ? 'پرداخت' : 'Payments'}</div>
        <h2 className="display mt-3 text-[38px] sm:text-[48px] lg:text-[56px] rtl:text-[32px] rtl:lg:text-[42px]">
          {fa ? (
            <>
              به روش <em>خودت</em> پرداخت کن.
            </>
          ) : (
            <>
              Pay <em>your</em> way.
            </>
          )}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3 lg:mt-10">
          <PayCard
            icon={<Wallet className="size-5" />}
            title={t({ en: 'Vigas Wallet', fa: 'کیف پول ویگاس' })}
            body={t({ en: 'Top up once, check out in one tap. Zero fees, instant refunds.', fa: 'یک بار شارژ کن و با یک لمس خرید کن. بدون کارمزد، بازگشت وجه آنی.' })}
            meta={fa ? 'بدون کارمزد' : '$0 fee'}
            accent
          />
          <PayCard
            icon={<CreditCard className="size-5" />}
            title={fa ? 'کارت به کارت' : 'Card to card · IRT'}
            body={fa ? 'مبلغ دقیق را از هر بانکی واریز کنید؛ سیستم به‌صورت خودکار تراکنش را تطبیق و تأیید می‌کند.' : 'For Toman buyers in the Persian store: transfer the exact amount from any Iranian bank, matched automatically.'}
            meta={fa ? 'تأیید ~۲ دقیقه' : 'Persian store only'}
          />
          <PayCard
            icon={
              <span className="flex -space-x-1.5">
                {CRYPTO.slice(0, 3).map((c) => (
                  <span key={c.id} className="size-4 rounded-full ring-2 ring-surface" style={{ background: c.color }} />
                ))}
              </span>
            }
            title={t({ en: 'Crypto gateway', fa: 'درگاه ارز دیجیتال' })}
            body={t({ en: 'USDT on TRC20 & BEP20, TON and TRX. Confirmed after one block.', fa: 'تتر روی TRC20 و BEP20، تون و ترون. تأیید پس از یک بلاک.' })}
            meta="USDT · TON · TRX"
          />
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="relative isolate overflow-hidden rounded-[26px] border border-line-strong bg-[#0d0a08] px-6 py-12 text-center text-white sm:px-10 lg:rounded-[32px] lg:px-12 lg:py-16">
          <div className="absolute -bottom-48 left-1/2 -z-10 size-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#ff5b1f,transparent)] opacity-80 lg:size-[560px]" />
          <div className="grid-bg absolute inset-0 -z-10 opacity-30" />
          <VigasMark className="mx-auto h-8 text-white" />
          <h2 className="display mt-6 text-[40px] text-white sm:text-[54px] lg:text-[64px] rtl:text-[32px] rtl:lg:text-[48px]">
            {fa ? (
              <>
                آماده‌ای؟ <em className="!text-[#ffb27a]">کیف پولت منتظره.</em>
              </>
            ) : (
              <>
                Ready? <em className="!text-[#dcae5c]">Your wallet’s waiting.</em>
              </>
            )}
          </h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => go('store')} className="btn-accent h-12 rounded-full px-7 text-[15px] font-bold">
              {enter}
            </button>
            <a href="/tg-shop" className="flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 text-[15px] font-semibold text-white">
              <Send className="size-4 text-[#2aabee]" />
              {t({ en: 'Open in Telegram', fa: 'باز کردن در تلگرام' })}
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[12.5px] text-ink-3 sm:px-6 lg:px-8">
          <Logo />
          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <a href={`https://t.me/${settings.supportUsername || 'vigas_support'}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-ink">
              <Headphones className="size-3.5" /> @{settings.supportUsername || 'vigas_support'}
            </a>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" /> {t({ en: 'Refund if not delivered', fa: 'بازگشت وجه در صورت عدم تحویل' })}
            </span>
            <span className="font-mono">vigas.app © 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LiveDeals({ onOpen, onAll }: { onOpen: (p: Product) => void; onAll: () => void }) {
  const { lang, t, products } = useStore();
  const fa = lang === 'fa';
  const items = useMemo(() => {
    const picks: Product[] = [];
    const add = (p?: Product) => {
      if (p && !picks.some((x) => x.id === p.id)) picks.push(p);
    };
    add(products.find((x) => /chatgpt/i.test(x.name.en)));
    add(products.find((x) => /claude/i.test(x.name.en)));
    add(products.find((x) => x.id === 'vigas-api'));
    add(products.find((x) => /capcut/i.test(x.name.en)));
    add(products.find((x) => /elevenlabs|canva|spotify/i.test(x.name.en)));
    for (const p of [...products].sort((a, b) => b.sold - a.sold)) {
      if (picks.length >= 5) break;
      add(p);
    }
    return picks.slice(0, 5);
  }, [products]);

  return (
    <div className="overflow-hidden rounded-[22px] border border-line-strong bg-surface/90 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55)] backdrop-blur">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5">
        <span className="flex items-center gap-2 text-[13px] font-bold">
          <span className="size-1.5 rounded-full bg-mint" />
          {t({ en: 'Live deals', fa: 'پیشنهادهای زنده' })}
        </span>
        <span className="rounded-md bg-mint/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-mint">{fa ? 'کارمزد ۰ · کیف پول' : '$0 fee · wallet'}</span>
      </div>
      {items.map((p) => {
        const pl = p.plans[0]!;
        const off = pl.was ? Math.round((1 - pl.usd / pl.was) * 100) : null;
        return (
          <button key={p.id} type="button" onClick={() => onOpen(p)} className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-start transition last:border-b-0 hover:bg-raised/60 sm:gap-3.5 sm:px-5">
            <ProductArt p={p} size="icon" className="size-10 shrink-0 rounded-xl ring-1 ring-line" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[14px] font-semibold">{tr(p.name, lang)}</span>
                {p.badge && <Badge kind={p.badge} />}
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] text-ink-3">
                <span className="text-mint">{p.requiresInput ? (fa ? 'ایمیل شخصی' : 'email') : fa ? 'آنی' : 'instant'}</span> · {tr(p.tagline, lang)}
              </div>
            </div>
            <div className="shrink-0 text-end">
              <Price usd={pl.usd} className="block font-mono text-[13.5px] font-semibold sm:text-[14px]" />
              <span className="font-mono text-[10.5px] text-ink-3">{off ? (fa ? `${num(off, lang)}٪ زیر قیمت رسمی` : `−${off}% vs retail`) : tr(pl.label, lang)}</span>
            </div>
            <ArrowUpRight className="hidden size-4 shrink-0 text-ink-3 sm:block rtl:-scale-x-100" />
          </button>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-raised/50 px-4 py-3 text-[12px] sm:px-5">
        <div className="flex gap-2">
          {[t({ en: 'AI Tools', fa: 'هوش مصنوعی' }), t({ en: 'API keys', fa: 'کلید API' })].map((x) => (
            <span key={x} className="rounded-md border border-line bg-surface px-2 py-1 text-ink-2">
              {x}
            </span>
          ))}
        </div>
        <button type="button" onClick={onAll} className="font-semibold text-violet">
          {fa ? `همه ${num(products.length, 'fa')} محصول ←` : `All ${products.length} products →`}
        </button>
      </div>
    </div>
  );
}

function StepCard({ n, title, body, children }: { n: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[24px] border border-line bg-surface">
      <div className="relative h-52 border-b border-line bg-bg/50">
        <div className="grid-bg absolute inset-0 opacity-50" />
        <div className="relative h-full">{children}</div>
      </div>
      <div className="p-6">
        <span className="font-mono text-[12px] font-bold text-accent">{n}</span>
        <div className="mt-2 text-[19px] font-bold">{title}</div>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{body}</p>
      </div>
    </div>
  );
}

function WebCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  const { lang, rate, t } = useStore();
  const min = Math.min(...p.plans.map((x) => x.usd));
  const was = p.plans[0]?.was;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface text-start transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_30px_60px_-30px_var(--vg-glow)]"
    >
      <div className="relative w-full overflow-hidden">
        <ProductArt p={p} size="md" className="aspect-[5/4] transition duration-500 group-hover:scale-[1.04]" />
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
          <span className="rounded-full bg-black/70 px-2 py-0.5 backdrop-blur-md [&_*]:!text-white">
            <Rating value={p.rating} />
          </span>
          {p.badge && <Badge kind={p.badge} onArt />}
        </div>
      </div>
      <div className="flex w-full flex-1 flex-col p-3.5 sm:p-4">
        <div className="truncate text-[14px] font-bold sm:text-[15px]">{tr(p.name, lang)}</div>
        <div className="mt-0.5 truncate text-[11.5px] text-ink-3 sm:text-[12px]">{tr(p.tagline, lang)}</div>
        <div className="mt-auto pt-3.5">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              {was && <div className="text-[10.5px] text-ink-3 line-through tabular-nums">{money(was, lang, { short: true, rate })}</div>}
              <Price usd={min} className="block text-[15px] font-extrabold tabular-nums sm:text-[16.5px]" />
            </div>
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-raised transition group-hover:border-accent group-hover:bg-accent group-hover:text-white sm:size-9">
              <Plus className="size-3.5 sm:size-4" />
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 font-mono text-[10px] text-ink-3 sm:text-[10.5px]">
            <span className="flex items-center gap-1 text-mint">
              <Zap className="size-3" />
              {p.requiresInput ? t({ en: 'email', fa: 'ایمیل شخصی' }) : t({ en: 'instant', fa: 'تحویل آنی' })}
            </span>
            <span>
              {num(Math.min(p.stock, 999), lang)} {t({ en: 'left', fa: 'موجود' })}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

function PayCard({ icon, title, body, meta, accent }: { icon: React.ReactNode; title: string; body: string; meta: string; accent?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[22px] border p-6 ${accent ? 'border-accent/40 bg-accent/[0.06]' : 'border-line bg-surface'}`}>
      {accent && <div className="glow-orb absolute -end-16 -top-16 size-48" />}
      <span className={`relative grid size-11 place-items-center rounded-xl ${accent ? 'btn-accent' : 'bg-raised text-ink'}`}>{icon}</span>
      <div className="relative mt-5 text-[18px] font-bold">{title}</div>
      <p className="relative mt-2 text-[13.5px] leading-relaxed text-ink-2">{body}</p>
      <div className="relative mt-5 font-mono text-[11px] font-semibold text-mint">{meta}</div>
    </div>
  );
}

/* ═════════════════════════ WEB APP ═════════════════════════ */

function WebApp({ page, product, go, home }: { page: Page; product?: Product; go: (p: Page, product?: Product) => void; home: () => void }) {
  const { lang, setLang, theme, setTheme, t, balance, rate, tasks, taskList, user } = useStore();
  const fa = lang === 'fa';
  const Back = fa ? ArrowRight : ArrowLeft;
  const openTasks = taskList.filter((x) => !['done', 'review'].includes(tasks[x.id] ?? 'todo')).length;
  const [taskOpen, setTaskOpen] = useState<Task | null>(null);
  const [questOpen, setQuestOpen] = useState<Quest | null>(null);
  const items: [Page, typeof Store, { en: string; fa: string }, number?][] = [
    ['store', Store, { en: 'Store', fa: 'فروشگاه' }],
    ['tasks', ListChecks, { en: 'Tasks', fa: 'تسک‌ها' }, openTasks],
    ['orders', Package, { en: 'Orders', fa: 'سفارش‌ها' }],
    ['wallet', Wallet, { en: 'Wallet', fa: 'کیف پول' }],
    ['profile', User, { en: 'Profile', fa: 'پروفایل' }],
  ];
  const titles: Record<Page, { en: string; fa: string }> = {
    store: { en: 'Store', fa: 'فروشگاه' },
    tasks: { en: 'Tasks', fa: 'تسک‌ها' },
    orders: { en: 'Orders', fa: 'سفارش‌ها' },
    wallet: { en: 'Wallet', fa: 'کیف پول' },
    profile: { en: 'Profile', fa: 'پروفایل' },
  };
  const initialLetter = (user?.firstName || (fa ? 'ع' : 'A')).slice(0, 1).toUpperCase();

  return (
    <div className="relative flex min-h-screen">
      {(taskOpen || questOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm anim-fade"
            onClick={() => {
              setTaskOpen(null);
              setQuestOpen(null);
            }}
          />
          <div className="no-scrollbar relative max-h-[90vh] w-full max-w-[460px] overflow-y-auto rounded-[28px] border border-line-strong bg-bg p-5 shadow-2xl anim-fade sm:p-6">
            {questOpen ? <QuestDetail q={questOpen} onClose={() => setQuestOpen(null)} /> : <TaskDetail task={taskOpen!} onClose={() => setTaskOpen(null)} />}
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-e border-line bg-surface/50 p-4 lg:flex">
        <button type="button" onClick={home} className="flex items-center gap-2 px-2 py-1.5">
          <Logo />
          <span className="rounded-md bg-accent/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent">{fa ? 'فروشگاه' : 'STORE'}</span>
        </button>
        <nav className="mt-6 space-y-1">
          {items.map(([id, Icon, l, count]) => {
            const on = page === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition ${on ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-raised hover:text-ink'}`}
              >
                <Icon className="size-[18px]" strokeWidth={on ? 2.3 : 1.9} />
                {tr(l, lang)}
                {!!count && <span className={`ms-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${on ? 'bg-bg/20 text-bg' : 'bg-mint/15 text-mint'}`}>{num(count, lang)}</span>}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto">
          <div className="relative isolate overflow-hidden rounded-2xl border border-line-strong bg-[#0d0a08] p-4 text-white">
            <div className="absolute -bottom-16 -end-10 -z-10 size-40 rounded-full bg-[radial-gradient(closest-side,#ff5b1f,transparent)] opacity-70" />
            <div className="text-[11px] text-white/55">{t({ en: 'Wallet balance', fa: 'موجودی کیف پول' })}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-black tabular-nums">{money(balance, lang, { short: true, rate })}</span>
              {fa && <span className="text-[11px] text-white/60">تومان</span>}
            </div>
            <button type="button" onClick={() => go('wallet')} className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-white text-[12.5px] font-bold text-black">
              <Plus className="size-3.5" strokeWidth={2.6} />
              {t({ en: 'Top up', fa: 'شارژ' })}
            </button>
          </div>
          <button type="button" onClick={home} className="mt-3 flex w-full items-center gap-1.5 px-2 py-1.5 text-[12.5px] font-semibold text-ink-3 hover:text-ink">
            <Back className="size-3.5" />
            vigas.app
          </button>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 pb-28 lg:pb-0">
        <div className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-xl sm:gap-3 sm:px-6 lg:gap-4 lg:px-8">
          {product ? (
            <button type="button" onClick={() => go('store')} className="flex min-w-0 items-center gap-1.5 text-[14px] font-semibold text-accent hover:opacity-85 lg:text-ink-2 lg:hover:text-ink">
              <Back className="size-4 shrink-0" />
              <span className="lg:hidden">{t({ en: 'Back', fa: 'بازگشت' })}</span>
              <span className="hidden lg:inline">{t({ en: 'Store', fa: 'فروشگاه' })}</span>
              <span className="hidden text-ink-3 lg:inline">/</span>
              <span className="hidden truncate text-ink lg:inline">{tr(product.name, lang)}</span>
            </button>
          ) : (
            <>
              <button type="button" onClick={home} className="lg:hidden">
                <Logo />
              </button>
              <h1 className="hidden text-[18px] font-bold lg:block">{tr(titles[page], lang)}</h1>
            </>
          )}
          <div className="ms-auto flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => go('wallet')}
              className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface pe-1 ps-2.5 text-[12px] font-bold sm:gap-2 sm:ps-3 sm:text-[13px]"
            >
              <Wallet className="hidden size-4 text-accent sm:block" />
              <Price usd={balance} className="tabular-nums" />
              <span className="grid size-7 place-items-center rounded-full bg-accent text-white">
                <Plus className="size-3.5" strokeWidth={2.6} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-ink-2 hover:text-ink"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <div className="hidden sm:block">
              <Segmented size="sm" value={lang} onChange={setLang} options={[{ v: 'en', label: 'EN' }, { v: 'fa', label: 'فا' }]} />
            </div>
            <button
              type="button"
              onClick={() => go('profile')}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent-2 to-accent text-[13px] font-bold text-white"
            >
              {initialLetter}
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-[1040px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {product ? (
            <ProductPage p={product} go={go} />
          ) : page === 'store' ? (
            <StorePage go={go} />
          ) : page === 'tasks' ? (
            <TasksPage onOpen={setTaskOpen} onQuest={setQuestOpen} />
          ) : page === 'orders' ? (
            <OrdersPage />
          ) : page === 'wallet' ? (
            <WalletPage go={go} />
          ) : (
            <div className="mx-auto max-w-[480px] [&>div]:!px-0 [&>div]:!pt-0">
              <ProfileTab />
            </div>
          )}
        </div>
      </main>

      {/* Mobile Floating Glass Dock */}
      <nav className="fixed inset-x-3 bottom-3 z-40 flex rounded-[26px] border border-line-strong bg-surface/85 p-1.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl lg:hidden">
        {items.map(([id, Icon, label]) => {
          const on = page === id && !product;
          return (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-[20px] py-2 text-[10.5px] font-semibold transition ${
                on ? 'bg-accent/12 text-accent' : 'text-ink-3'
              }`}
            >
              <Icon className="size-[20px]" strokeWidth={on ? 2.3 : 1.8} />
              {tr(label, lang)}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function StoreCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  const { lang, t } = useStore();
  const min = Math.min(...p.plans.map((x) => x.usd));
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface text-start transition duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_24px_48px_-28px_var(--vg-glow)] active:scale-[0.98]"
    >
      <div className="relative w-full overflow-hidden">
        <ProductArt p={p} size="sm" className="aspect-[5/4] transition duration-500 group-hover:scale-[1.04] sm:hidden" />
        <ProductArt p={p} size="md" className="hidden aspect-[5/4] transition duration-500 group-hover:scale-[1.04] sm:flex" />
        <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
          <span className="rounded-full bg-black/70 px-2 py-0.5 backdrop-blur-md [&_*]:!text-white">
            <Rating value={p.rating} />
          </span>
          {p.badge && <Badge kind={p.badge} onArt />}
        </div>
      </div>
      <div className="flex w-full flex-1 flex-col p-3 sm:p-3.5">
        <div className="truncate text-[13.5px] font-bold sm:text-[14.5px]">{tr(p.name, lang)}</div>
        <div className="mt-0.5 truncate text-[11px] text-ink-3 sm:text-[12px]">{tr(p.tagline, lang)}</div>
        <div className="mt-auto flex items-end justify-between gap-1.5 pt-2.5 sm:pt-3">
          <Price usd={min} className="text-[14.5px] font-extrabold tabular-nums sm:text-[16px]" />
          <span className="shrink-0 font-mono text-[10px] text-ink-3">
            {num(Math.min(p.stock, 999), lang)} {t({ en: 'left', fa: 'موجود' })}
          </span>
        </div>
      </div>
    </button>
  );
}

function StorePage({ go }: { go: (p: Page, product?: Product) => void }) {
  const { lang, t, tasks, taskList, products } = useStore();
  const fa = lang === 'fa';
  const Chev = fa ? ChevronLeft : ChevronRight;
  const [cat, setCat] = useState<Cat>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'popular' | 'price'>('popular');
  const list = useMemo(() => {
    const l = products.filter((p) => (cat === 'all' || p.cat === cat) && (!q || (p.name.en + p.name.fa + p.tagline.en + p.tagline.fa).toLowerCase().includes(q.toLowerCase())));
    return sort === 'price' ? [...l].sort((a, b) => a.plans[0]!.usd - b.plans[0]!.usd) : [...l].sort((a, b) => b.sold - a.sold);
  }, [cat, products, q, sort]);
  const trending = useMemo(() => [...products].sort((a, b) => b.sold - a.sold).slice(0, 5), [products]);
  const vigas = products.find((p) => p.id === 'vigas-api') ?? products[0]!;
  const featuredDeal =
    products.find((p) => /chatgpt/i.test(p.name.en) && p.id !== vigas.id) ??
    products.find((p) => /claude|capcut|canva/i.test(p.name.en) && p.id !== vigas.id) ??
    products.find((p) => p.id !== vigas.id) ??
    products[0]!;
  const dealMinUsd = featuredDeal ? Math.min(...featuredDeal.plans.map((x) => x.usd)) : 0;
  const openTasks = taskList.filter((x) => !['done', 'review'].includes(tasks[x.id] ?? 'todo'));
  const openReward = openTasks.reduce((a, b) => a + b.reward, 0);

  return (
    <div className="anim-fade">
      {/* Mobile Search Bar (MiniApp position) */}
      <div className="mb-4 lg:hidden">
        <label className="flex h-11 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 text-ink-3 focus-within:border-line-strong">
          <Search className="size-4 shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t({ en: 'Search ChatGPT, CapCut, Claude, VPN, API…', fa: 'جستجوی ChatGPT، کپ‌کات، کلود، VPN، API…' })}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-ink-3"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} className="text-ink-3">
              <X className="size-4" />
            </button>
          )}
        </label>
      </div>

      {/* Mobile Promo Carousel + Compact Green Tasks Strip (Exact MiniApp Style) */}
      {!q && cat === 'all' && vigas && (
        <div className="lg:hidden">
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4">
            <button
              type="button"
              onClick={() => go('store', vigas)}
              className="relative isolate flex w-[86%] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[22px] border border-line-strong bg-[#0d0a08] p-4 text-start text-white"
            >
              <div className="absolute -bottom-24 end-[-30px] -z-10 size-64 rounded-full bg-[radial-gradient(closest-side,#ff5b1f,transparent)] opacity-80" />
              <div className="grid-bg absolute inset-0 -z-10 opacity-40" />
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#3fd68b]">
                  <span className="size-1.5 rounded-full bg-[#3fd68b]" />
                  75 MODELS · $0 MARKUP
                </div>
                <div className="display mt-3 text-[30px] text-white rtl:text-[26px]">
                  {fa ? (
                    <>
                      یک کلید،
                      <br />
                      <em className="!text-[#ffb27a]">همه مدل‌ها.</em>
                    </>
                  ) : (
                    <>
                      One key.
                      <br />
                      <em className="!text-[#dcae5c]">Every mind.</em>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[12px] text-white/60">{t({ en: 'Vigas API credit from $5', fa: 'اعتبار API ویگاس از ۵ دلار' })}</span>
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff8a3d] to-[#ff5b1f] shadow-[0_0_30px_#ff5b1f]">
                  <VigasMark className="h-3.5 text-white" />
                </span>
              </div>
            </button>
            {featuredDeal && (
              <button
                type="button"
                onClick={() => go('store', featuredDeal)}
                className="relative w-[86%] shrink-0 snap-center overflow-hidden rounded-[22px] border border-line bg-surface p-4 text-start"
              >
                <div className="kicker">{t({ en: 'Deal of the week', fa: 'پیشنهاد ویژه' })}</div>
                <div className="mt-2 max-w-[60%] text-[19px] font-bold leading-snug">
                  {tr(featuredDeal.name, lang)}
                </div>
                <div className="mt-1.5 text-[14px] font-extrabold text-accent">
                  <Price usd={dealMinUsd} />
                </div>
                <div className="mt-1 max-w-[60%] truncate text-[11.5px] text-ink-3">{tr(featuredDeal.warranty, lang)}</div>
                <ProductArt p={featuredDeal} size="sm" className="absolute bottom-4 end-4 h-20 w-28 rotate-[-6deg] rounded-xl shadow-xl ring-1 ring-line" />
              </button>
            )}
          </div>
          {openTasks.length > 0 && (
            <button
              type="button"
              onClick={() => go('tasks')}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-mint/25 bg-mint/[0.07] p-3 text-start"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/15 text-mint">
                <ListChecks className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold">
                  {num(openTasks.length, lang)} {t({ en: 'tasks waiting for you', fa: 'تسک فعال منتظر شماست' })}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[11.5px] text-ink-3">
                  {t({ en: 'Earn up to', fa: 'تا سقف' })} <RewardPill usd={openReward} /> {t({ en: 'for your wallet', fa: 'برای کیف پول' })}
                </span>
              </span>
              <Chev className="size-4 shrink-0 text-ink-3" />
            </button>
          )}
        </div>
      )}

      {/* Desktop Balanced Bento (Zero Black Void — Matches MiniApp Visual Hierarchy) */}
      {!q && cat === 'all' && vigas && (
        <div className="hidden grid-cols-[1.45fr_1fr] items-stretch gap-4 lg:grid">
          <button
            type="button"
            onClick={() => go('store', vigas)}
            className="relative isolate flex h-full min-h-[264px] flex-col justify-between overflow-hidden rounded-[24px] border border-line-strong bg-[#0d0a08] p-7 text-start text-white transition hover:border-accent/50"
          >
            <div className="absolute -bottom-36 end-[-50px] -z-10 size-[380px] rounded-full bg-[radial-gradient(closest-side,#ff5b1f,transparent)] opacity-80" />
            <div className="grid-bg absolute inset-0 -z-10 opacity-40" />
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.16em] text-[#3fd68b]">
                <span className="size-1.5 rounded-full bg-[#3fd68b]" />
                75 MODELS · $0 MARKUP
              </div>
              <div className="display mt-4 text-[50px] text-white rtl:text-[40px]">
                {fa ? (
                  <>
                    یک کلید،
                    <br />
                    <em className="!text-[#ffb27a]">همه مدل‌ها.</em>
                  </>
                ) : (
                  <>
                    One key.
                    <br />
                    <em className="!text-[#dcae5c]">Every mind.</em>
                  </>
                )}
              </div>
            </div>
            <div className="mt-6 flex items-end justify-between gap-4">
              <span className="text-[13px] text-white/65">{t({ en: 'Vigas API credit from $5 · key issued instantly', fa: 'اعتبار API ویگاس از ۵ دلار · صدور فوری کلید' })}</span>
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff8a3d] to-[#ff5b1f] shadow-[0_0_36px_#ff5b1f]">
                <VigasMark className="h-4 text-white" />
              </span>
            </div>
          </button>
          <div className="flex flex-col gap-4">
            {featuredDeal && (
              <button
                type="button"
                onClick={() => go('store', featuredDeal)}
                className="relative flex-1 overflow-hidden rounded-[22px] border border-line bg-surface p-5 text-start transition hover:border-line-strong"
              >
                <div className="kicker">{t({ en: 'Deal of the week', fa: 'پیشنهاد ویژه' })}</div>
                <div className="mt-2 max-w-[64%] text-[20px] font-bold leading-snug">
                  {tr(featuredDeal.name, lang)}
                </div>
                <div className="mt-1.5 text-[15px] font-extrabold text-accent">
                  <Price usd={dealMinUsd} />
                </div>
                <div className="mt-1 max-w-[60%] truncate text-[12px] text-ink-3">{tr(featuredDeal.warranty, lang)}</div>
                <ProductArt p={featuredDeal} size="sm" className="absolute -bottom-2 end-4 h-20 w-32 rotate-[-6deg] rounded-xl shadow-xl ring-1 ring-line" />
              </button>
            )}
            <button
              type="button"
              onClick={() => go('tasks')}
              className="flex items-center gap-3.5 rounded-[22px] border border-mint/25 bg-mint/[0.07] p-4 text-start transition hover:border-mint/45"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint/15 text-mint">
                <ListChecks className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-bold">
                  {num(openTasks.length, lang)} {t({ en: 'tasks waiting for you', fa: 'تسک فعال منتظر شماست' })}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
                  {t({ en: 'Earn up to', fa: 'تا سقف' })} <RewardPill usd={openReward} />
                </span>
              </span>
              <Chev className="size-4 shrink-0 text-mint" />
            </button>
          </div>
        </div>
      )}

      {/* Clean MiniApp Pill Chips + Desktop Inline Search/Sort */}
      <div className="sticky top-16 z-20 -mx-4 mt-4 bg-bg/90 px-4 py-2.5 backdrop-blur-lg lg:mx-0 lg:mt-6 lg:flex lg:items-center lg:gap-3 lg:px-0">
        <div className="no-scrollbar flex gap-2 overflow-x-auto lg:flex-1">
          {CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition sm:text-[13px] ${
                cat === c.id ? 'bg-ink text-bg' : 'border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              {tr(c.label, lang)}
              <span className="ms-1.5 font-mono text-[10.5px] opacity-55">{num(c.id === 'all' ? products.length : products.filter((p) => p.cat === c.id).length, lang)}</span>
            </button>
          ))}
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <label className="flex h-10 w-60 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-ink-3 focus-within:border-line-strong">
            <Search className="size-4 shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t({ en: 'Search products…', fa: 'جستجوی محصول…' })}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
            />
            {q && (
              <button type="button" onClick={() => setQ('')} className="text-ink-3">
                <X className="size-3.5" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setSort(sort === 'popular' ? 'price' : 'popular')}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-ink-2 hover:border-line-strong hover:text-ink"
          >
            {sort === 'popular' ? t({ en: 'Most popular', fa: 'پرفروش‌ترین' }) : t({ en: 'Lowest price', fa: 'ارزان‌ترین' })}
            <ChevronDown className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Trending Now Ranked Row (Exact MiniApp Feature) */}
      {!q && cat === 'all' && (
        <section className="mt-4 lg:mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold lg:text-[17px]">{t({ en: 'Trending now', fa: 'پرفروش‌های امروز' })}</h2>
            <span className="flex items-center gap-0.5 text-[12px] font-semibold text-ink-3">
              {t({ en: 'Top 5', fa: '۵ برتر' })}
              <Chev className="size-4" />
            </span>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
            {trending.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => go('store', p)}
                className="group w-[148px] shrink-0 text-start transition hover:-translate-y-0.5 lg:w-auto"
              >
                <div className="relative overflow-hidden rounded-2xl ring-1 ring-line">
                  <ProductArt p={p} size="sm" className="aspect-[4/3] transition duration-500 group-hover:scale-[1.04]" />
                  <span className="absolute start-2 top-2 grid size-6 place-items-center rounded-full bg-black/75 font-mono text-[11px] font-bold text-white backdrop-blur">
                    {num(i + 1, lang)}
                  </span>
                </div>
                <div className="mt-2 truncate text-[13px] font-bold">{tr(p.name, lang)}</div>
                <div className="text-[12px] text-ink-3">
                  {t({ en: 'from', fa: 'از' })} <Price usd={Math.min(...p.plans.map((x) => x.usd))} className="font-semibold text-ink" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* All Products Grid (MiniApp-style Crisp Cards) */}
      <section className="mt-6 lg:mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold lg:text-[17px]">
            {cat === 'all' ? t({ en: 'All products', fa: 'همه محصولات' }) : tr(CATS.find((c) => c.id === cat)!.label, lang)}
            <span className="ms-2 font-mono text-[12px] font-medium text-ink-3">{num(list.length, lang)}</span>
          </h2>
          <button
            type="button"
            onClick={() => setSort(sort === 'popular' ? 'price' : 'popular')}
            className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-semibold text-ink-2 lg:hidden"
          >
            {sort === 'popular' ? t({ en: 'Popular', fa: 'پرفروش‌ترین' }) : t({ en: 'Price', fa: 'ارزان‌ترین' })}
            <ChevronDown className="size-3" />
          </button>
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <StoreCard key={p.id} p={p} onOpen={() => go('store', p)} />
          ))}
        </div>
        {list.length === 0 && <div className="py-20 text-center text-ink-3">{t({ en: 'Nothing found', fa: 'موردی پیدا نشد' })}</div>}
      </section>
    </div>
  );
}

function ProductPage({ p, go }: { p: Product; go: (pg: Page, product?: Product) => void }) {
  const { lang, rate, t, products, settings } = useStore();
  const [pi, setPi] = useState(Math.min(1, p.plans.length - 1));
  const [qty, setQty] = useState(1);
  const [checkout, setCheckout] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const plan = p.plans[pi] ?? p.plans[0]!;
  const related = products.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 4);
  const webShareUrl = `https://shop.vigas.app/p/${p.id}`;
  const botUser = (settings.botUsername || 'vigasai').replace(/^@/, '');
  const tgShareUrl = `https://t.me/${botUser}?start=p_${p.id}`;

  const copyWebLink = () => {
    navigator.clipboard?.writeText(webShareUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const mobileCheckoutBox = (
    <div className="mt-6 lg:hidden">
      {checkout ? (
        <div className="rounded-[24px] border border-line-strong bg-surface p-5">
          <Checkout mode="order" product={p} plan={plan} qty={qty} usd={plan.usd * qty} onClose={() => setCheckout(false)} onViewOrders={() => go('orders')} />
        </div>
      ) : (
        <>
          <div className="kicker mb-2.5">{t({ en: 'Choose a plan', fa: 'انتخاب پلن' })}</div>
          <div className={`grid gap-2 ${p.plans.length === 1 ? 'grid-cols-1' : p.plans.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {p.plans.map((pl, i) => {
              const on = i === pi;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setPi(i)}
                  className={`relative rounded-2xl border p-3 text-start transition ${
                    on ? 'border-accent bg-accent/[0.08] shadow-[0_0_0_3px_var(--vg-glow)]' : 'border-line bg-surface'
                  }`}
                >
                  {on && (
                    <span className="absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-accent text-white">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                  )}
                  <div className="text-[12.5px] font-bold">{tr(pl.label, lang)}</div>
                  <div className="mt-1.5">
                    <Price usd={pl.usd} className="text-[14px] font-extrabold tabular-nums" />
                  </div>
                  <div className="mt-1 truncate text-[10px] text-ink-3">{tr(pl.note, lang)}</div>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-surface p-3.5">
            <div>
              <div className="text-[13.5px] font-bold">{t({ en: 'Quantity', fa: 'تعداد' })}</div>
              <div className="text-[11px] text-ink-3">
                {num(Math.min(p.stock, 999), lang)} {t({ en: 'in stock · max 10', fa: 'موجود · حداکثر ۱۰' })}
              </div>
            </div>
            <Stepper value={qty} onChange={setQty} max={Math.min(10, p.stock)} />
          </div>
          <button
            type="button"
            onClick={() => setCheckout(true)}
            className="btn-accent mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold"
          >
            {t({ en: 'Buy for', fa: 'خرید با' })} <Price usd={plan.usd * qty} />
          </button>
          <p className="mt-2.5 text-center text-[11px] text-ink-3">{lang === 'fa' ? 'کیف پول · کارت به کارت · تتر و تون' : 'Wallet · USDT · TON · TRX'}</p>
        </>
      )}
    </div>
  );

  return (
    <div className="anim-fade">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div>
          <div className="relative">
            <div className="glow-orb absolute inset-x-10 top-10 h-56" />
            <ProductArt p={p} size="lg" className="relative aspect-[16/10] rounded-[26px] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line-strong sm:hidden" />
            <ProductArt p={p} size="xl" className="relative hidden aspect-[16/10] rounded-[26px] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line-strong sm:flex" />
          </div>
          <div className="mt-5 text-center lg:mt-6 lg:flex lg:items-start lg:justify-between lg:gap-4 lg:text-start">
            <div>
              <h2 className="text-[26px] font-extrabold tracking-tight sm:text-[34px]">{tr(p.name, lang)}</h2>
              <p className="mt-1 text-[13.5px] text-ink-2 sm:text-[14.5px]">{tr(p.tagline, lang)}</p>
            </div>
            {p.badge && (
              <div className="hidden lg:block">
                <Badge kind={p.badge} />
              </div>
            )}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 lg:mt-4 lg:justify-start">
            <span className="rounded-full border border-line bg-surface px-3 py-1.5">
              <Rating value={p.rating} />
            </span>
            <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink-2">
              {num(p.sold, lang)} {t({ en: 'sold', fa: 'فروش' })}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-mint">
              <ShieldCheck className="size-3.5" />
              {tr(p.warranty, lang)}
            </span>
            {p.badge && (
              <span className="lg:hidden">
                <Badge kind={p.badge} />
              </span>
            )}
            <button
              type="button"
              onClick={copyWebLink}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                copiedLink
                  ? 'border-mint/40 bg-mint/12 text-mint'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              {copiedLink ? <Check className="size-3.5" strokeWidth={2.6} /> : <Link2 className="size-3.5 text-accent" />}
              {copiedLink ? t({ en: 'Link copied', fa: 'لینک کپی شد' }) : t({ en: 'Copy link', fa: 'کپی لینک محصول' })}
            </button>
          </div>

          {mobileCheckoutBox}

          <PostPurchaseDeliverableCard p={p} className="mt-6 lg:mt-7" />

          <div className="kicker mb-3 mt-6 lg:mt-7">{t({ en: 'Key features', fa: 'ویژگی‌های این محصول' })}</div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {p.features[lang].map((f) => (
              <div key={f} className="flex items-start gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-[13.5px] font-medium">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-mint/15">
                  <Check className="size-3 text-mint" strokeWidth={3} />
                </span>
                {f}
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
              <Link2 className="size-4 text-accent" />
              {t({ en: 'Direct product links', fa: 'لینک اختصاصی این محصول' })}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center gap-2 rounded-xl border border-line bg-bg p-2">
                <span dir="ltr" className="min-w-0 flex-1 truncate px-1.5 font-mono text-[11.5px] text-ink-2">
                  shop.vigas.app/p/{p.id}
                </span>
                <CopyButton text={webShareUrl} />
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-bg p-2">
                <span dir="ltr" className="min-w-0 flex-1 truncate px-1.5 font-mono text-[11.5px] text-ink-2">
                  t.me/{botUser}?start=p_{p.id}
                </span>
                <CopyButton text={tgShareUrl} />
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              [Zap, { en: 'Instant delivery', fa: 'تحویل آنی' }],
              [ShieldCheck, { en: 'Secure checkout', fa: 'پرداخت امن' }],
              [Headphones, { en: '24/7 support', fa: 'پشتیبانی ۲۴/۷' }],
            ].map(([Icon, l], i) => {
              const I = Icon as typeof Zap;
              return (
                <div key={i} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-[12.5px] font-semibold text-ink-2">
                  <I className="size-4 text-accent" />
                  {tr(l as { en: string; fa: string }, lang)}
                </div>
              );
            })}
          </div>
        </div>

        {/* Desktop Sticky Checkout Card */}
        <div className="hidden rounded-[26px] border border-line-strong bg-surface p-6 lg:sticky lg:top-[88px] lg:block">
          {checkout ? (
            <Checkout mode="order" product={p} plan={plan} qty={qty} usd={plan.usd * qty} onClose={() => setCheckout(false)} onViewOrders={() => go('orders')} />
          ) : (
            <>
              <div className="kicker mb-3">{t({ en: 'Choose a plan', fa: 'انتخاب پلن' })}</div>
              <div className="space-y-2.5">
                {p.plans.map((pl, i) => {
                  const on = pi === i;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setPi(i)}
                      className={`relative flex w-full items-center gap-3 rounded-2xl border p-3.5 text-start transition ${
                        on ? 'border-accent bg-accent/[0.08] shadow-[0_0_0_3px_var(--vg-glow)]' : 'border-line bg-bg hover:border-line-strong'
                      }`}
                    >
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-accent bg-accent text-white' : 'border-line-strong'}`}>
                        {on && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-bold">{tr(pl.label, lang)}</span>
                        <span className="block text-[11.5px] text-ink-3">{tr(pl.note, lang)}</span>
                      </span>
                      <span className="shrink-0 text-end">
                        <Price usd={pl.usd} className="block text-[14.5px] font-extrabold tabular-nums" />
                        {pl.was && <span className="text-[11px] text-ink-3 line-through tabular-nums">{money(pl.was, lang, { short: true, rate })}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-bg p-3.5">
                <div>
                  <div className="text-[14px] font-bold">{t({ en: 'Quantity', fa: 'تعداد' })}</div>
                  <div className="text-[11.5px] text-ink-3">
                    {num(Math.min(p.stock, 999), lang)} {t({ en: 'in stock', fa: 'موجود' })}
                  </div>
                </div>
                <Stepper value={qty} onChange={setQty} max={Math.min(10, p.stock)} />
              </div>
              <div className="mb-3 mt-6 flex items-baseline justify-between">
                <span className="text-[13px] text-ink-2">{t({ en: 'Total', fa: 'مبلغ کل' })}</span>
                <Price usd={plan.usd * qty} className="text-[26px] font-extrabold tabular-nums" />
              </div>
              <button type="button" onClick={() => setCheckout(true)} className="btn-accent flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold">
                {t({ en: 'Buy for', fa: 'خرید با' })} <Price usd={plan.usd * qty} />
              </button>
              <p className="mt-3 text-center text-[11.5px] text-ink-3">{lang === 'fa' ? 'کیف پول · کارت به کارت · تتر · تون' : 'Wallet · USDT · TON · TRX'}</p>
            </>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-12 lg:mt-14">
          <h3 className="text-[17px] font-bold lg:text-[18px]">{t({ en: 'You may also like', fa: 'شاید این‌ها را هم بخواهید' })}</h3>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {related.map((x) => (
              <StoreCard key={x.id} p={x} onOpen={() => go('store', x)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PageTitle({ fa, en }: { fa: React.ReactNode; en: React.ReactNode }) {
  const { lang } = useStore();
  return <h2 className="display text-[38px] sm:text-[52px] rtl:text-[30px] rtl:sm:text-[42px]">{lang === 'fa' ? fa : en}</h2>;
}

function TasksPage({ onOpen, onQuest }: { onOpen: (t: Task) => void; onQuest: (q: Quest) => void }) {
  const { lang, t, tasks, taskList, questList } = useStore();
  const [f, setF] = useState<'all' | 'todo' | 'done'>('todo');
  const list = filterTasks(f, tasks, taskList);
  return (
    <div className="anim-fade">
      <PageTitle
        fa={
          <>
            تسک بزن، <em>پاداش بگیر.</em>
          </>
        }
        en={
          <>
            Do tasks, <em>get paid.</em>
          </>
        }
      />

      {/* Mobile Top TasksSummary (Exact MiniApp Order) */}
      <div className="mt-4 lg:hidden">
        <TasksSummary />
      </div>

      {/* Reward Boxes: Mobile Snap-Scroll Carousel (MiniApp) + Desktop Equal-Height 3-Col Grid */}
      {questList.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex items-end justify-between lg:mb-4 lg:mt-8">
            <div>
              <h3 className="text-[16px] font-bold lg:text-[18px]">{lang === 'fa' ? 'باکس‌های جایزه' : 'Reward boxes'}</h3>
              <p className="mt-0.5 text-[11.5px] text-ink-3 lg:text-[12.5px]">
                {lang === 'fa' ? 'چند تسک، یک جایزه بزرگ — باکس را باز کن و جایزه بگیر.' : 'Open a box, finish the tasks inside, then confirm to claim the prize.'}
              </p>
            </div>
            <span className="font-mono text-[11px] text-ink-3">{num(questList.length, lang)}</span>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x items-stretch gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
            {questList.map((q) => (
              <QuestCard key={q.id} q={q} onOpen={() => onQuest(q)} className="w-[252px] shrink-0 snap-start lg:w-auto" />
            ))}
          </div>
        </>
      )}

      {/* Mobile Daily Check-in right below Boxes (Exact MiniApp Order) */}
      <div className="mt-4 lg:hidden">
        <DailyCheckin />
      </div>

      {/* Single Tasks (Full-width Un-truncated List) + Desktop Sticky Sidebar */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:mt-10 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold lg:text-[18px]">{lang === 'fa' ? 'تسک‌های تکی' : 'Single tasks'}</h3>
            <span className="font-mono text-[11px] text-ink-3">
              {num(list.length, lang)} {t({ en: 'tasks', fa: 'تسک' })}
            </span>
          </div>
          <div className="mb-4">
            <TaskFilters value={f} onChange={setF} />
          </div>
          <div className="space-y-2.5">
            {list.map((task) => (
              <TaskCard key={task.id} task={task} onOpen={() => onOpen(task)} />
            ))}
          </div>
          {list.length === 0 && <div className="py-16 text-center text-ink-3">{t({ en: 'All caught up', fa: 'همه تسک‌ها انجام شده' })}</div>}
        </div>
        <div className="hidden space-y-3 lg:sticky lg:top-[88px] lg:block">
          <TasksSummary />
          <DailyCheckin />
          <div className="rounded-2xl border border-line bg-surface p-4 text-[12.5px] leading-6 text-ink-2">
            <div className="mb-1 text-[13.5px] font-bold text-ink">{t({ en: 'How verification works', fa: 'تأیید چطور انجام می‌شود؟' })}</div>
            {t({
              en: 'Channel and group tasks are checked instantly by our bot. App sign-ups are matched by email with the partner within 24 hours.',
              fa: 'تسک‌های کانال و گروه فوراً توسط ربات بررسی می‌شوند. ثبت‌نام در اپ‌ها با ایمیل شما و حداکثر تا ۲۴ ساعت با همکار تطبیق داده می‌شود.',
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function OrdersPage() {
  const { orders, t } = useStore();
  const [f, setF] = useState<'all' | 'delivered' | 'processing'>('all');
  const list = orders.filter((o) => f === 'all' || o.status === f);
  return (
    <div className="anim-fade">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle
          fa={
            <>
              سفارش‌های <em>من</em>
            </>
          }
          en={
            <>
              My <em>orders</em>
            </>
          }
        />
        <Segmented
          value={f}
          onChange={setF}
          options={[
            { v: 'all', label: t({ en: 'All', fa: 'همه' }) },
            { v: 'delivered', label: t({ en: 'Delivered', fa: 'تحویل‌شده' }) },
            { v: 'processing', label: t({ en: 'Processing', fa: 'در حال انجام' }) },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface p-10 text-center text-[13.5px] text-ink-3">
          {t({ en: 'No orders yet. Pick any product from the store to get started.', fa: 'هنوز سفارشی ثبت نکرده‌اید. اولین محصول خود را از فروشگاه انتخاب کنید.' })}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:mt-8">
          {list.map((o) => (
            <OrderRow key={o.id} o={o} />
          ))}
        </div>
      )}
    </div>
  );
}

function WalletPage({ go }: { go: (p: Page) => void }) {
  const { lang, rate, t, balance, redeemGiftCode, referralBotLink } = useStore();
  const fa = lang === 'fa';
  const [amt, setAmt] = useState(25);
  const [pay, setPay] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [giftCode, setGiftCode] = useState('');
  const [giftMsg, setGiftMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [giftBusy, setGiftBusy] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleRedeem = async () => {
    if (!giftCode.trim()) return;
    setGiftBusy(true);
    setGiftMsg(null);
    const res = await redeemGiftCode(giftCode.trim());
    setGiftBusy(false);
    setGiftMsg({
      ok: res.ok,
      text: res.ok
        ? t({
            en: `Added ${money(res.amountUsd ?? 5, 'en', { rate })} to your wallet!`,
            fa: `مبلغ ${money(res.amountUsd ?? 5, 'fa', { rate })} به کیف پول شما اضافه شد!`,
          })
        : res.error || t({ en: 'Invalid or already used code', fa: 'کد نامعتبر یا قبلاً استفاده شده است' }),
    });
    if (res.ok) {
      setGiftCode('');
      setTimeout(() => {
        setRedeemOpen(false);
        setGiftMsg(null);
      }, 1500);
    }
  };

  const quickActions = [
    {
      icon: Plus,
      label: t({ en: 'Top up', fa: 'شارژ' }),
      accent: true,
      onClick: () => setPay(true),
    },
    {
      icon: Ticket,
      label: t({ en: 'Redeem', fa: 'کد هدیه' }),
      accent: false,
      onClick: () => setRedeemOpen(true),
    },
    {
      icon: Gift,
      label: t({ en: 'Gift', fa: 'هدیه' }),
      accent: false,
      onClick: () => go('tasks'),
    },
    {
      icon: copiedInvite ? Check : Users,
      label: copiedInvite ? t({ en: 'Copied', fa: 'کپی شد' }) : t({ en: 'Invite', fa: 'دعوت' }),
      accent: false,
      onClick: () => {
        navigator.clipboard?.writeText(referralBotLink).catch(() => {});
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 1800);
      },
    },
  ];

  return (
    <div className="anim-fade">
      {redeemOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm anim-fade" onClick={() => setRedeemOpen(false)} />
          <div className="relative w-full max-w-[420px] rounded-[28px] border border-line-strong bg-bg p-6 shadow-2xl anim-fade">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[17px] font-bold">{t({ en: 'Redeem gift code', fa: 'اعمال کد هدیه' })}</h3>
              <button type="button" onClick={() => setRedeemOpen(false)} className="grid size-8 place-items-center rounded-full border border-line bg-raised text-ink">
                <X className="size-4" />
              </button>
            </div>
            <p className="mb-3 text-[12.5px] text-ink-2">
              {t({ en: 'Enter a Vigas gift card or voucher code (try VIGAS5).', fa: 'کد هدیه یا ووچر ویگاس خود را وارد کنید (مثلاً VIGAS5).' })}
            </p>
            <input
              dir="ltr"
              value={giftCode}
              onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
              placeholder="VIGAS5"
              className="h-12 w-full rounded-xl border border-line bg-surface px-4 font-mono text-[15px] font-bold uppercase tracking-wider text-ink outline-none focus:border-accent"
            />
            {giftMsg && <div className={`mt-2.5 text-[12.5px] font-semibold ${giftMsg.ok ? 'text-mint' : 'text-danger'}`}>{giftMsg.text}</div>}
            <button
              type="button"
              disabled={giftBusy || !giftCode.trim()}
              onClick={handleRedeem}
              className="btn-accent mt-4 h-12 w-full rounded-full text-[14.5px] font-bold disabled:opacity-40"
            >
              {giftBusy ? t({ en: 'Checking…', fa: 'در حال بررسی…' }) : t({ en: 'Redeem code', fa: 'ثبت کد هدیه' })}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="relative isolate overflow-hidden rounded-[26px] border border-line-strong bg-[#0d0a08] p-6 text-white sm:p-8">
            <div className="absolute -bottom-40 end-[-60px] -z-10 size-[420px] rounded-full bg-[radial-gradient(closest-side,#ff5b1f,transparent)] opacity-70" />
            <div className="grid-bg absolute inset-0 -z-10 opacity-30" />
            <div className="flex items-center justify-between">
              <Logo />
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-white/70">{fa ? 'IRT · تومان' : 'USD'}</span>
            </div>
            <div className="mt-8 text-[13px] text-white/55 sm:mt-10">{t({ en: 'Available balance', fa: 'موجودی قابل استفاده' })}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[40px] font-black leading-none tracking-tight tabular-nums sm:text-[54px]">{money(balance, lang, { short: true, rate })}</span>
              {fa && <span className="text-[15px] font-semibold text-white/60 sm:text-[16px]">تومان</span>}
            </div>
            <div className="mt-3 font-mono text-[12px] text-[#3fd68b]">{fa ? `≈ ${money(balance, 'en', { rate })} · بدون کارمزد` : `≈ ${money(balance, 'fa', { rate })} · $0 fee`}</div>
          </div>

          {/* 4 MiniApp Quick-Action Squircle Buttons */}
          <div className="mt-4 grid grid-cols-4 gap-2.5">
            {quickActions.map((a, i) => {
              const Icon = a.icon;
              return (
                <button key={i} type="button" onClick={a.onClick} className="flex flex-col items-center gap-2 rounded-2xl py-2 transition hover:bg-surface/60">
                  <span
                    className={`grid size-13 place-items-center rounded-[18px] transition sm:size-14 ${
                      a.accent ? 'btn-accent' : 'border border-line bg-surface text-ink hover:border-line-strong'
                    }`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="text-[12px] font-semibold text-ink-2">{a.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Top-Up Card on Mobile (MiniApp Order: Right under 4 buttons) */}
          <div className="mt-4 rounded-[24px] border border-line-strong bg-surface p-5 lg:hidden">
            {pay ? (
              <Checkout mode="topup" usd={amt} onClose={() => setPay(false)} />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-bold">{t({ en: 'Quick top-up', fa: 'شارژ سریع' })}</span>
                  <span className="text-[11px] text-ink-3">{fa ? 'کارت به کارت یا تتر' : 'Crypto · $0 fee'}</span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {TOPUP_PRESETS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmt(v)}
                      className={`rounded-xl border py-2.5 text-[12px] font-bold transition ${
                        amt === v ? 'border-accent bg-accent/12 text-ink' : 'border-line bg-bg text-ink-2'
                      }`}
                    >
                      {money(v, lang, { short: true, rate })}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setPay(true)} className="btn-accent mt-3.5 h-12 w-full rounded-full text-[14px] font-bold">
                  {t({ en: 'Top up', fa: 'شارژ' })} <Price usd={amt} />
                </button>
              </>
            )}
          </div>

          <h3 className="mb-3 mt-7 text-[16px] font-bold">{t({ en: 'My discount codes', fa: 'کدهای تخفیف من' })}</h3>
          <div className="grid grid-cols-1 gap-3 [&>div]:contents">
            <CouponList />
          </div>
          <h3 className="mb-3 mt-7 text-[16px] font-bold">{t({ en: 'Activity', fa: 'تراکنش‌ها' })}</h3>
          <TxnList />
        </div>

        {/* Desktop Sticky Top-up Sidebar */}
        <div className="hidden rounded-[26px] border border-line-strong bg-surface p-6 lg:sticky lg:top-[88px] lg:block">
          {pay ? (
            <Checkout mode="topup" usd={amt} onClose={() => setPay(false)} />
          ) : (
            <>
              <div className="text-[17px] font-bold">{t({ en: 'Top up wallet', fa: 'شارژ کیف پول' })}</div>
              <p className="mt-1 text-[12.5px] text-ink-3">{fa ? 'کارت به کارت یا ارز دیجیتال · بدون کارمزد' : 'Crypto via gateway · zero fees'}</p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                {TOPUP_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmt(v)}
                    className={`rounded-xl border py-3.5 text-[14px] font-bold transition ${amt === v ? 'border-accent bg-accent/10 text-ink' : 'border-line bg-bg text-ink-2'}`}
                  >
                    <Price usd={v} />
                  </button>
                ))}
              </div>
              <div className="mt-6 flex items-baseline justify-between border-t border-line pt-4">
                <span className="text-[13px] text-ink-2">{t({ en: 'You pay', fa: 'مبلغ پرداختی' })}</span>
                <Price usd={amt} className="text-[24px] font-extrabold tabular-nums" />
              </div>
              <button type="button" onClick={() => setPay(true)} className="btn-accent mt-4 h-12 w-full rounded-full text-[14.5px] font-bold">
                {t({ en: 'Continue', fa: 'ادامه' })}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
