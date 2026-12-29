import Link from 'next/link';
import { Suspense } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { getHomeFeed, getModels } from '@/lib/data';
import { HeaderAccount } from './header-account';
import { LanguageSwitch } from './language-switch';
import { MobileNav } from './mobile-nav';
import { QuickSearch } from './quick-search';
import { ThemeToggle } from './theme-toggle';
import { Icon, LogoMark } from './ui';
import { toolsHref } from '@/lib/tool-urls';

export type NavKey = 'home' | 'chat' | 'models' | 'leaderboard' | 'news' | 'tools' | 'shop' | 'none';

const EN_NAV: Array<[NavKey, string, string]> = [
  ['models', 'Models', '/models'],
  ['leaderboard', 'Benchmarks', '/leaderboard'],
  ['tools', 'Tools', '/tools'],
  ['news', 'News', '/news'],
  ['shop', 'Store', '/shop'],
  ['chat', 'Chat', '/chat'],
];

const FA_NAV: Array<[NavKey, string, string]> = [
  ['models', 'مدل‌ها', '/models'],
  ['leaderboard', 'بنچمارک', '/leaderboard'],
  ['tools', 'ابزارها', '/fa/tools'],
  ['news', 'اخبار', '/news/fa'],
  ['shop', 'فروشگاه', '/shop'],
  ['chat', 'چت', '/chat'],
];

export function SiteHeader({
  active = 'none',
  ticker = true,
  lang = 'en',
  altHref,
}: {
  active?: NavKey;
  ticker?: boolean;
  lang?: 'en' | 'fa';
  altHref?: string;
}) {
  const isFa = lang === 'fa';
  const nav = isFa ? FA_NAV : EN_NAV;
  const homeHref = isFa ? '/fa' : '/';

  return (
    <>
      <header className="site-header">
        <div className="hdr">
          <Suspense
            fallback={
              <span className="hdr-menu hdr-menu-pill" aria-hidden="true">
                <LogoMark size={20} />
                <span
                  className={isFa ? 'fa-ui' : 'sf'}
                  dir={isFa ? 'rtl' : 'ltr'}
                  style={{ fontSize: isFa ? 18 : 22, fontWeight: isFa ? 800 : undefined, lineHeight: 1 }}
                >
                  {isFa ? 'ویگاس' : 'Vigas'}
                </span>
                <Icon name="chevDown" size={14} className="hdr-menu-chev" />
              </span>
            }
          >
            <MobileNav active={active} nav={nav} lang={lang} altHref={altHref} />
          </Suspense>
          <Link href={homeHref} aria-label={isFa ? 'صفحه اصلی ویگاس' : 'Vigas home'} className="hdr-logo">
            <LogoMark size={26} />
            <span
              className={isFa ? 'fa-ui' : 'sf'}
              dir={isFa ? 'rtl' : 'ltr'}
              style={{
                fontSize: isFa ? 22 : 26,
                fontWeight: isFa ? 800 : undefined,
                lineHeight: 1,
                letterSpacing: isFa ? 0 : '-.01em',
              }}
            >
              {isFa ? 'ویگاس' : 'Vigas'}
            </span>
          </Link>
          <nav aria-label={isFa ? 'منوی اصلی' : 'Primary'} className="hdr-nav">
            {nav.map(([id, label, href]) => (
              <Link key={id} href={href} aria-current={id === active ? 'page' : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="hdr-actions">
            <ThemeToggle variant="icon" lang={lang} />
            <LanguageSwitch variant="header" lang={lang} altHref={altHref} />
            <QuickSearch lang={lang} />
            <HeaderAccount lang={lang} />
          </div>
        </div>
      </header>
      {ticker && <Ticker lang={lang} />}
    </>
  );
}

interface TickerItem {
  k: string;
  c: string;
  text: string;
  href: string;
  lang?: 'en' | 'fa';
}

const TICKER_CAT_FA: Record<string, string> = {
  Models: 'مدل‌ها',
  Agents: 'ایجنت‌ها',
  Analysis: 'تحلیل',
  Policy: 'سیاست‌گذاری',
  Hardware: 'سخت‌افزار',
  Funding: 'سرمایه‌گذاری',
  Tools: 'ابزارها',
};

async function Ticker({ lang = 'en' }: { lang?: 'en' | 'fa' }) {
  'use cache';
  cacheLife('content');
  // The header is on every page. A tag here would make every page render again whenever a
  // story is published, so the ticker refreshes on its own hourly lifetime instead.
  cacheTag('models');
  const [feed, models] = await Promise.all([getHomeFeed({ lang }), getModels()]);
  const isFa = lang === 'fa';
  const catBadge = (cat: string) => (isFa ? (TICKER_CAT_FA[cat] ?? cat) : cat.toUpperCase());
  const items: TickerItem[] = [];
  const news = feed.news;
  if (news[0]) items.push({ k: catBadge(news[0].category), c: 'var(--vg-orange-text)', text: news[0].title, href: `/news/${news[0].slug}`, lang: news[0].lang });
  const drop = [...models].sort((a, b) => a.priceChange24h - b.priceChange24h)[0];
  if (drop && drop.priceChange24h < 0) {
    items.push({
      k: `▼ ${Math.abs(drop.priceChange24h)}%`,
      c: 'var(--vg-green)',
      text: isFa ? `کاهش تعرفه API مدل ${drop.name}` : `${drop.name} API price`,
      href: '/models',
      lang,
    });
  }
  const top = feed.topAgents[0];
  if (top) {
    items.push({
      k: isFa ? 'رتبه ۱' : '#1',
      c: 'var(--vg-sand)',
      text: isFa ? `${top.name.replace(/ \(.*\)$/, '')} · ${top.winRate.toFixed(2)}% سهم برد` : `${top.name.replace(/ \(.*\)$/, '')} · ${top.winRate.toFixed(2)}% win share`,
      href: '/leaderboard',
      lang,
    });
  }
  if (news[1]) items.push({ k: catBadge(news[1].category), c: 'var(--vg-orange-text)', text: news[1].title, href: `/news/${news[1].slug}`, lang: news[1].lang });
  const tool = feed.trendingTools[0];
  if (tool) {
    items.push({
      k: isFa ? 'ابزارها' : 'TOOLS',
      c: 'var(--vg-teal)',
      text: isFa ? `${tool.name} در صدر دایرکتوری ابزارها` : `${tool.name} tops the tools directory this week`,
      href: toolsHref(lang, `/${tool.slug}`),
      lang,
    });
  }
  for (const n of news.slice(2, 4)) items.push({ k: catBadge(n.category), c: 'var(--vg-orange-text)', text: n.title, href: `/news/${n.slug}`, lang: n.lang });
  if (items.length === 0) return null;

  const row = (copy: boolean) =>
    items.map((t, i) => (
      <Link key={`${copy ? 'b' : 'a'}${i}`} href={t.href} tabIndex={copy ? -1 : undefined}>
        <b
          className={isFa ? 'fa-ui' : 'mn'}
          style={{ fontSize: 12, fontWeight: 600, marginInlineEnd: 8, color: t.c }}
        >
          {t.k}
        </b>
        <bdi dir={t.lang === 'fa' ? 'rtl' : 'ltr'} lang={t.lang ?? 'en'} className={t.lang === 'fa' ? 'fa-ui' : undefined}>
          {t.text}
        </bdi>
      </Link>
    ));

  return (
    <section className="ticker" aria-label={isFa ? 'به‌روزرسانی زنده' : 'Live updates'}>
      <div className="ticker-live bg-signal-grad" aria-hidden="true" style={{ color: '#fff', fontWeight: 700, letterSpacing: isFa ? 0 : '.08em' }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', display: 'inline-block', boxShadow: '0 0 8px rgba(255,255,255,.8)' }} />
        {isFa ? 'زنده' : 'LIVE'}
      </div>
      <div className="ticker-viewport">
        <div className="ticker-track">
          {row(false)}
          <span aria-hidden="true" style={{ display: 'contents' }}>
            {row(true)}
          </span>
        </div>
      </div>
    </section>
  );
}
