import Link from 'next/link';
import type { CSSProperties } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { formatCompact, formatPricePerMillion, timeAgo, type ModelListItem } from '@vigas/core';
import { Colonnade } from '@/components/colonnade';
import { HeroApiPanel } from '@/components/hero-api-panel';
import { LanguageSwitch } from '@/components/language-switch';
import { NewsletterForm } from '@/components/newsletter-form';
import { RouterViz } from '@/components/obsidian-viz';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { ArrowLink, Avatar, Icon, JsonLd, OrgMark, ToolMark } from '@/components/ui';
import { getHomeFeed, getLeaderboardData, getModels, getNews, getTools } from '@/lib/data';
import { articleImageUrl } from '@/lib/media';
import { organizationLd, pageMetadata, websiteLd } from '@/lib/seo';
import { TOOL_CATEGORY_LABELS_FA } from '@/lib/seo-catalog';
import { localizeTool } from '@/lib/tools-fa';

export const metadata = pageMetadata({
  title: 'ویگاس — سریع‌ترین API هوش مصنوعی، چت رایگان، لیدربورد و اخبار',
  absoluteTitle: true,
  description:
    'ویگاس؛ دسترسی یکپارچه به تمام مدل‌های برتر هوش مصنوعی با کمترین تعرفه مستقیم توکن، چت هوشمند رایگان، رده‌بندی زنده مدل‌ها، اخبار فارسی هوش مصنوعی و دایرکتوری ابزارها.',
  path: '/fa',
  locale: 'fa_IR',
  alternatesLanguages: { en: '/', fa: '/fa', 'x-default': '/' },
});

const line = '1px solid var(--vg-line)';

const FA_CATS: Record<string, string> = {
  Models: 'مدل‌ها',
  Agents: 'ایجنت‌ها',
  Analysis: 'تحلیل',
  Policy: 'سیاست‌گذاری',
  Hardware: 'سخت‌افزار',
  Funding: 'سرمایه‌گذاری',
  Tools: 'ابزارها',
};

const FA_FLAGS: Record<string, string> = {
  Breaking: 'فوری',
  Analysis: 'تحلیل',
  Exclusive: 'اختصاصی',
};

function toFaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

function faAgo(iso: string, now: Date): string {
  const t = timeAgo(iso, now);
  if (t === 'now') return 'هم‌اکنون';
  const m = /^(\d+)\s*(min|m|h|d|w)$/i.exec(t);
  if (!m) return t;
  const units: Record<string, string> = { min: 'دقیقه پیش', m: 'دقیقه پیش', h: 'ساعت پیش', d: 'روز پیش', w: 'هفته پیش' };
  return `${toFaDigits(m[1]!)} ${units[m[2]!.toLowerCase()] ?? ''}`;
}

const priceChange = (m: ModelListItem) =>
  m.priceChange24h < 0
    ? { text: `▼ ${Math.abs(m.priceChange24h)}%`, color: 'var(--vg-green)' }
    : m.priceChange24h > 0
      ? { text: `▲ ${m.priceChange24h}%`, color: 'var(--vg-red)' }
      : { text: '—', color: 'var(--vg-ink3)' };

export default async function PersianHomePage() {
  'use cache';
  cacheLife('content');
  cacheTag('news', 'leaderboard', 'models', 'tools');

  const [feed, models, news, tools, board] = await Promise.all([
    getHomeFeed({ lang: 'fa' }),
    getModels(),
    getNews({ lang: 'fa', limit: 9 }),
    getTools({ sort: 'votes' }),
    getLeaderboardData('overall'),
  ]);
  const providers = new Set(models.map((m) => m.org)).size;
  const sessions = formatCompact(board.totalSessions);
  const now = new Date();
  const today = now.toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const [lead, ...restNews] = news.items;
  const secondary = restNews.slice(0, 3);
  const rail = restNews.slice(3, 8);

  return (
    <div dir="rtl" lang="fa" className="fa-ui">
      <JsonLd data={[organizationLd('fa'), websiteLd('fa')]} />
      <SiteHeader active="home" lang="fa" />
      <main id="main">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section style={{ position: 'relative', overflow: 'hidden', borderBottom: line }}>
          <div
            aria-hidden="true"
            className="dot-grid"
            style={{
              position: 'absolute',
              inset: 0,
              WebkitMaskImage: 'radial-gradient(ellipse 60% 75% at 70% 35%,#000 15%,transparent 72%)',
              maskImage: 'radial-gradient(ellipse 60% 75% at 70% 35%,#000 15%,transparent 72%)',
            }}
          />
          <div aria-hidden="true" className="hero-glow" />
          <div className="wrap hero-inner" style={{ position: 'relative' }}>
            <div style={{ flex: '1.05 1 460px', minWidth: 0 }}>
              <div className="lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                <span className="led" />
                ویگاس · {toFaDigits(models.length)} مدل · {toFaDigits(providers)} آزمایشگاه · ۰٪ کارمزد
              </div>
              <h1 style={{ fontSize: 'clamp(42px,11vw,66px)', lineHeight: 1.1, fontWeight: 800, margin: '16px 0 18px' }}>
                ویگاس؛ سریع‌ترین API.
                <br />
                <em className="hi" style={{ color: 'var(--vg-sand)' }}>ارزان‌ترین</em> نرخ توکن.
              </h1>
              <p style={{ fontSize: 'clamp(15px,1.4vw,17.5px)', color: 'var(--vg-ink2)', maxWidth: 500, margin: '0 0 24px', lineHeight: 1.8 }}>
                در ویگاس با یک کلید سازگار با OpenAI یا چت رایگان، به همه مدل‌های پیشتاز هوش مصنوعی با قیمت خود آزمایشگاه دسترسی دارید.
              </p>
              <div className="home-cta-row">
                <Link href="/chat" className="btn key" style={{ minHeight: 54, padding: '0 22px', fontSize: 15.5 }}>
                  <Icon name="spark" size={16} />
                  ورود به چت
                </Link>
                <Link href="/signup?next=/dashboard%23keys" className="btn gh" style={{ minHeight: 54, padding: '0 20px', fontSize: 15.5 }}>
                  دریافت کلید
                </Link>
                <Link href="/models" className="btn gh home-cta-third" style={{ minHeight: 54, padding: '0 20px', fontSize: 15 }}>
                  مدل‌ها و قیمت‌ها
                </Link>
              </div>
              <div className="hero-spec-strip">
                <span className="mn" dir="ltr" style={{ color: 'var(--vg-ink2)' }}>
                  api.vigas.ai/v1
                </span>
                <span>·</span>
                <span>Failover خودکار</span>
                <span>·</span>
                <span style={{ color: 'var(--vg-green)' }}>۵ دلار اعتبار هدیه</span>
              </div>
            </div>

            {/* Mobile-only compact RouterViz card right below hero CTA (matches vigas-design-2026 MHome) */}
            <div className="home-mob-only" style={{ width: '100%' }}>
              <div
                style={{
                  borderRadius: 24,
                  border: line,
                  background: 'var(--vg-surface)',
                  padding: '16px 16px 8px',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="lbl" style={{ color: 'var(--vg-ink2)' }}>یک کلید. همه‌ی مغزها.</span>
                  <span className="mn" dir="ltr" style={{ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 999, background: 'var(--vg-green-soft)', color: 'var(--vg-green)' }}>
                    p50 112ms
                  </span>
                </div>
                <RouterViz width={340} height={225} compact style={{ marginTop: 4 }} />
              </div>
            </div>

            <div style={{ flex: '1 1 430px', minWidth: 0 }}>
              <HeroApiPanel models={models} lang="fa" />

              {/* Mobile-only 3-tile quick nav + vibrant $5 welcome credit card (matches vigas-design-2026 MHome) */}
              <div className="home-mob-only">
                <div className="home-quick-grid">
                  <Link href="/leaderboard" className="home-quick-tile">
                    <Icon name="bars" size={20} style={{ color: 'var(--vg-sand)' }} />
                    <span>بنچمارک</span>
                  </Link>
                  <Link href="/tools" className="home-quick-tile">
                    <Icon name="sliders" size={20} style={{ color: 'var(--vg-indigo)' }} />
                    <span>ابزارها</span>
                  </Link>
                  <Link href="/news/fa" className="home-quick-tile">
                    <Icon name="text" size={20} style={{ color: 'var(--vg-green)' }} />
                    <span>اخبار AI</span>
                  </Link>
                </div>
                <Link href="/signup?next=/dashboard" className="home-gift-banner bg-signal-grad">
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      insetInlineEnd: -34,
                      top: -34,
                      width: 140,
                      height: 140,
                      borderRadius: '50%',
                      border: '18px solid rgba(255,255,255,.15)',
                    }}
                  />
                  <div style={{ position: 'relative' }}>
                    <Icon name="spark" size={20} style={{ color: '#fff' }} />
                    <div className="dsp" dir="ltr" style={{ fontSize: 42, lineHeight: 1.05, color: '#fff', marginTop: 8, textAlign: 'start' }}>
                      $5.00
                    </div>
                    <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,.9)', marginTop: 4 }}>
                      اعتبار هدیه هنگام ثبت‌نام — بدون نیاز به کارت
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── Numbers ──────────────────────────────────────────────────── */}
        <section aria-label="آمار ویگاس" className="home-desk-only" style={{ borderBottom: line, background: 'var(--vg-bg2)' }}>
          <div className="stats">
            {[
              [toFaDigits(models.length), 'مدل آنلاین در گیت‌وی'],
              [toFaDigits(providers), 'آزمایشگاه و ارائه‌دهنده'],
              [sessions, 'نشست واقعی API'],
              ['۰٪', 'کارمزد اضافی تا ۵ دلار اول'],
            ].map(([big, label]) => (
              <div key={label}>
                <div className="stat-val" dir="ltr" style={{ display: 'inline-block', fontWeight: 700 }}>
                  {big}
                </div>
                <div className="lbl" style={{ marginTop: 8 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Obsidian Signal Statement · یک کلید. همه‌ی مغزها. ────────── */}
        <section className="router-band home-desk-only" aria-label="یک کلید برای همه مدل‌های هوش مصنوعی">
          <div
            aria-hidden="true"
            className="line-grid"
            style={{
              position: 'absolute',
              inset: 0,
              WebkitMaskImage: 'radial-gradient(ellipse 65% 70% at 50% 55%, #000, transparent 74%)',
              maskImage: 'radial-gradient(ellipse 65% 70% at 50% 55%, #000, transparent 74%)',
            }}
          />
          <div className="router-band-grid">
            <div>
              <div className="lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--vg-orange-text)' }}>§</span> وعده ما
              </div>
              <h2 className="dsp" style={{ fontSize: 'clamp(40px,5.4vw,72px)', margin: '16px 0 18px' }}>
                یک کلید.
                <br />
                <span className="text-signal">همه‌ی مغزها.</span>
              </h2>
              <p style={{ fontSize: 16.5, lineHeight: 1.85, color: 'var(--vg-ink2)', maxWidth: 460, margin: 0 }}>
                Anthropic، OpenAI، Google، DeepSeek، Meta، xAI و You.com — همه از یک اندپوینت سازگار با OpenAI، با Failover خودکار در چند میلی‌ثانیه.
              </p>
            </div>
            <RouterViz />
          </div>
        </section>

        {/* ── § 01 Platform ────────────────────────────────────────────── */}
        <section className="sec-pad" style={{ borderBottom: line }} aria-labelledby="platform-fa">
          <div className="wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap', marginBottom: 36 }}>
              <div>
                <div className="lbl">§ ۰۱ — زیرساخت و بخش‌های ویگاس</div>
                <h2 id="platform-fa" style={{ fontSize: 'clamp(30px,3.8vw,48px)', lineHeight: 1.22, fontWeight: 700, margin: '12px 0 0' }}>
                  چهار بخش کلیدی. <em className="hi">یک حساب و کمترین تعرفه.</em>
                </h2>
              </div>
              <p style={{ maxWidth: 460, color: 'var(--vg-ink2)', margin: 0, lineHeight: 1.8 }}>
                عملکرد واقعی مدل‌ها را در لیدربورد مقایسه کنید، اخبار تحلیل‌شده هوش مصنوعی را بخوانید، بهترین ابزارها را بشناسید و با ارزان‌ترین API به تولید بروید.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <Link href="/models" className="lift bento-card" style={{ flex: '2 1 520px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span className="lbl">۰۱ · گیت‌وی API سریع و ارزان</span>
                  <span style={{ fontSize: 12, color: 'var(--vg-orange-text)', background: 'var(--vg-orange-soft)', borderRadius: 6, padding: '3px 8px' }}>
                    سازگار با OpenAI
                  </span>
                </div>
                <h3 style={{ fontSize: 'clamp(24px,2.6vw,32px)', lineHeight: 1.25, margin: 0, fontWeight: 700 }}>
                  همه مدل‌های برتر پشت <em className="hi">یک آدرس API.</em>
                </h3>
                <p style={{ margin: 0, color: 'var(--vg-ink2)', maxWidth: 520, lineHeight: 1.75 }}>
                  شارژ اعتباری شفاف، انتقال دقیق تعرفه اصلی آزمایشگاه‌ها بدون کارمزد پنهان، و Failover خودکار در چند میلی‌ثانیه.
                </p>
                <div dir="ltr" style={{ marginTop: 'auto', border: line, borderRadius: 14, overflow: 'hidden', background: 'var(--vg-bg2)' }}>
                  {feed.prices.slice(0, 3).map((m, i) => (
                    <div
                      key={m.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0,1fr) minmax(56px,auto) minmax(56px,auto)',
                        gap: 10,
                        alignItems: 'center',
                        padding: '11px 16px',
                        borderTop: i ? '1px solid var(--vg-line-soft)' : undefined,
                        fontSize: 14,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <OrgMark org={m.org} size={22} radius={6} fontSize={11} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</span>
                      </span>
                      <span className="mn" style={{ fontSize: 13, textAlign: 'right', color: 'var(--vg-ink2)' }}>
                        {formatPricePerMillion(m.inputPerMillionMicros)}
                      </span>
                      <span className="mn" style={{ fontSize: 13, textAlign: 'right' }}>
                        {formatPricePerMillion(m.outputPerMillionMicros)}
                      </span>
                    </div>
                  ))}
                </div>
              </Link>

              <Link href="/leaderboard" className="lift bento-card" style={{ flex: '1 1 320px' }}>
                <span className="lbl">۰۲ · لیدربورد زنده مدل‌ها</span>
                <h3 style={{ fontSize: 26, lineHeight: 1.28, margin: 0, fontWeight: 700 }}>
                  رتبه‌بندی بر پایه <em className="hi">آزمون واقعی.</em>
                </h3>
                <p style={{ margin: 0, color: 'var(--vg-ink2)', lineHeight: 1.75 }}>
                  سهم برد از {sessions} نشست واقعی گیت‌وی و ارزیابی‌های معتبر.
                </p>
                <div
                  aria-hidden="true"
                  dir="ltr"
                  style={{ marginTop: 'auto', display: 'flex', alignItems: 'flex-end', gap: 10, height: 112, padding: '0 6px', borderBottom: '1px solid var(--vg-line2)' }}
                >
                  {feed.topAgents.slice(0, 6).map((a, i) => {
                    const max = feed.topAgents[0]?.winRate || 1;
                    const bg =
                      i === 0
                        ? 'repeating-linear-gradient(90deg,#FF6A1A 0 5px,#D9530C 5px 6px)'
                        : i < 3
                          ? 'repeating-linear-gradient(90deg,#E3B65C 0 5px,#B88E3F 5px 6px)'
                          : 'var(--vg-pillar)';
                    return <span key={a.modelId} style={{ flex: 1, height: `${Math.round((a.winRate / max) * 100)}%`, background: bg, borderRadius: '3px 3px 0 0' }} />;
                  })}
                </div>
              </Link>

              <Link href="/news/fa" className="lift bento-card" style={{ flex: '1 1 320px' }}>
                <span className="lbl">۰۳ · اخبار فارسی هوش مصنوعی</span>
                <h3 style={{ fontSize: 26, lineHeight: 1.28, margin: 0, fontWeight: 700 }}>
                  اخباری که <em className="hi">بازار مدل‌ها را تکان می‌دهد.</em>
                </h3>
                <p style={{ margin: 0, color: 'var(--vg-ink2)', lineHeight: 1.75 }}>
                  گزارش‌های تحلیلی اختصاصی به زبان فارسی با اتصال مستقیم به آمار تعرفه و رتبه‌بندی ویگاس.
                </p>
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column' }}>
                  {feed.news.slice(0, 2).map((n) => (
                    <div key={n.slug} style={{ padding: '9px 0', borderTop: line }}>
                      <div style={{ fontSize: 12, color: 'var(--vg-orange-text)', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span>{FA_CATS[n.category] ?? n.category}</span>
                        <span style={{ color: 'var(--vg-ink3)' }}>· {faAgo(n.publishedAt, now)}</span>
                      </div>
                      <div style={{ fontSize: 15, lineHeight: 1.5, fontWeight: 600, marginTop: 3 }}>
                        {n.title}
                      </div>
                    </div>
                  ))}
                </div>
              </Link>

              <Link href="/tools" className="lift bento-card" style={{ flex: '1.2 1 340px' }}>
                <span className="lbl">۰۴ · دایرکتوری ابزارهای AI</span>
                <h3 style={{ fontSize: 26, lineHeight: 1.28, margin: 0, fontWeight: 700 }}>
                  {toFaDigits(tools.length)} ابزار برتر، <em className="hi">با رأی سازندگان.</em>
                </h3>
                <p style={{ margin: 0, color: 'var(--vg-ink2)', lineHeight: 1.75 }}>
                  معرفی و مقایسه ابزارهای کدنویسی، تصویر، ویدیو، صدا و پژوهش با آیکون و تصویر واقعی.
                </p>
                <div aria-hidden="true" dir="ltr" style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8 }}>
                  {tools.slice(0, 8).map((t) => (
                    <ToolMark
                      key={t.slug}
                      slug={t.slug}
                      iconUrl={t.iconUrl}
                      color={t.color}
                      letter={t.letter}
                      size={44}
                      radius={12}
                      fontSize={18}
                      style={{ width: '100%', height: 'auto', aspectRatio: '1' }}
                    />
                  ))}
                </div>
              </Link>

              <div className="pocket-card bg-signal-grad" style={{ flex: '1 1 320px' }}>
                <span className="mn" style={{ fontSize: 12, color: 'rgba(255,255,255,.8)' }}>همه‌جا · اندروید و iOS</span>
                <h3 style={{ fontSize: 30, lineHeight: 1.2, margin: 0, fontWeight: 800, color: '#fff' }}>
                  ویگاس،
                  <br />
                  <span style={{ opacity: 0.92 }}>در جیب شما.</span>
                </h3>
                <p style={{ margin: 0, color: 'rgba(255,255,255,.86)', maxWidth: 200, fontSize: 14, lineHeight: 1.7 }}>
                  مصرف API، رتبه‌بندی، اخبار و کیف‌پول — بومی و سریع.
                </p>
                <div className="pocket-phone" aria-hidden="true" dir="ltr">
                  <div style={{ width: 34, height: 4, borderRadius: 99, background: 'rgba(255,255,255,.22)', margin: '0 auto' }} />
                  <div className="mn" style={{ marginTop: 12, fontSize: 17, fontWeight: 700, color: '#fff' }}>$5.00</div>
                  <div style={{ marginTop: 10, display: 'flex', alignItems: 'flex-end', gap: 4, height: 54 }}>
                    {[30, 55, 40, 86, 28, 62, 48].map((h, idx) => (
                      <span
                        key={idx}
                        style={{
                          flex: 1,
                          height: `${h}%`,
                          borderRadius: 3,
                          background: idx === 3 ? '#FF5A1F' : 'rgba(255,255,255,.2)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <span
                  style={{
                    marginTop: 'auto',
                    alignSelf: 'flex-start',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: 'rgba(0,0,0,.25)',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#fff',
                  }}
                >
                  <Icon name="phone" size={14} />
                  به‌زودی
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Drop-in Code Playground (Obsidian Signal 2026) ──────────── */}
        <section className="playground-band" aria-label="اتصال یک‌خطی API">
          <div className="playground-grid">
            <div>
              <div className="lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--vg-orange-text)' }}>§</span> جایگزین مستقیم
              </div>
              <h2 style={{ fontSize: 'clamp(32px,4vw,52px)', lineHeight: 1.18, fontWeight: 800, margin: '14px 0 24px' }}>
                فقط یک خط را
                <br />
                <span className="text-signal">عوض کنید.</span>
              </h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
                {[
                  ['سازگار با SDK اوپن‌ای‌آی', 'پایتون، نود، گو، cURL و Cursor — کد فعلی شما همین حالا کار می‌کند.'],
                  ['Failover خودکار در میلی‌ثانیه', 'اگر یک ارائه‌دهنده کند یا قطع شود، مسیر به‌صورت خودکار تغییر می‌کند.'],
                  ['یک فاکتور برای همه مدل‌ها', 'شارژ آسان با رمزارز (USDT، TON، BTC) و Telegram Stars از AvexPay.'],
                ].map(([head, desc]) => (
                  <li key={head} style={{ display: 'flex', gap: 13, alignItems: 'flex-start' }}>
                    <span style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--vg-orange-soft)', color: 'var(--vg-orange-text)', display: 'grid', placeItems: 'center', flexShrink: 0, marginTop: 2 }}>
                      <Icon name="check" size={14} />
                    </span>
                    <div>
                      <div style={{ fontSize: 15.5, fontWeight: 700 }}>{head}</div>
                      <div style={{ fontSize: 14, color: 'var(--vg-ink2)', lineHeight: 1.7, marginTop: 2 }}>{desc}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="playground-terminal" dir="ltr">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '13px 18px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#ff5f57' }} />
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#febc2e' }} />
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#28c840' }} />
                <div style={{ display: 'flex', gap: 4, marginLeft: 14 }}>
                  {['Python', 'TypeScript', 'cURL', 'Cursor'].map((tabLabel, idx) => (
                    <span
                      key={tabLabel}
                      className="mn"
                      style={{
                        fontSize: 11.5,
                        padding: '4px 11px',
                        borderRadius: 999,
                        background: idx === 0 ? 'rgba(255,255,255,.11)' : 'transparent',
                        color: idx === 0 ? '#fff' : 'rgba(255,255,255,.45)',
                      }}
                    >
                      {tabLabel}
                    </span>
                  ))}
                </div>
                <span className="mn" style={{ marginLeft: 'auto', fontSize: 11.5, padding: '4px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,.1)', color: 'rgba(255,255,255,.78)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FF5A1F' }} />
                  gemini-4-hydrogen
                </span>
              </div>
              <pre
                className="mn"
                style={{
                  margin: 0,
                  padding: '22px 22px',
                  fontSize: 13.5,
                  lineHeight: 1.75,
                  overflowX: 'auto',
                  color: '#e7e5e0',
                }}
              >{`from openai import OpenAI

client = OpenAI(
    base_url="https://api.vigas.ai/v1",
    api_key="sk-vg-v1-••••••••",
)

res = client.chat.completions.create(
    model="google/gemini-4-hydrogen",
    messages=[{"role": "user", "content": "Hello Vigas!"}],
)`}</pre>
              <div className="mn" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 18px', borderTop: '1px solid rgba(255,255,255,.08)', fontSize: 12, color: 'rgba(255,255,255,.55)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#3EE39B' }} />
                  200 OK · streamed 412 tokens
                </span>
                <span style={{ color: '#3EE39B' }}>$0.0000 (Free)</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── § 02 Live market ─────────────────────────────────────────── */}
        <section className="sec-pad" style={{ borderBottom: line }} aria-labelledby="market-fa">
          <div className="wrap">
            <div style={{ marginBottom: 36 }}>
              <div className="lbl">§ ۰۲ — بازار زنده مدل‌ها</div>
              <h2 id="market-fa" style={{ fontSize: 'clamp(30px,3.8vw,48px)', lineHeight: 1.2, fontWeight: 700, margin: '12px 0 0' }}>
                تعرفه‌های لحظه‌ای و رتبه‌بندی، <em className="hi">به‌روزرسانی دقیقه‌ای.</em>
              </h2>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ flex: '1 1 520px', minWidth: 0, background: 'var(--vg-surface)', border: line, borderRadius: 22, overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 22px', borderBottom: line, gap: 10 }}>
                  <h3 style={{ fontSize: 22, margin: 0, fontWeight: 700 }}>تعرفه‌های زنده API</h3>
                  <span className="lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="led" />
                    به‌ازای ۱ میلیون توکن
                  </span>
                </div>
                <div dir="ltr" className="live-prices-list">
                  <div
                    aria-hidden="true"
                    className="mn live-prices-grid"
                    style={{ paddingTop: 10, paddingBottom: 10, fontSize: 12, color: 'var(--vg-ink3)', textTransform: 'uppercase', letterSpacing: '.06em', background: 'var(--vg-bg2)' }}
                  >
                    <span>Model</span>
                    <span style={{ textAlign: 'right' }}>Input</span>
                    <span style={{ textAlign: 'right' }}>Output</span>
                    <span className="col-24h" style={{ textAlign: 'right' }}>24h</span>
                  </div>
                  {feed.prices.map((m) => {
                    const chg = priceChange(m);
                    return (
                      <Link
                        key={m.id}
                        href={`/models?q=${encodeURIComponent(m.id)}`}
                        className="hov live-prices-grid"
                        style={{ paddingTop: 13, paddingBottom: 13, borderTop: '1px solid var(--vg-line-soft)', color: 'var(--vg-ink)' }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                          <OrgMark org={m.org} size={30} radius={9} fontSize={15} />
                          <span style={{ minWidth: 0 }}>
                            <span style={{ display: 'block', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</span>
                            <span className="mn" style={{ display: 'block', fontSize: 12, color: 'var(--vg-ink3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {m.id}
                            </span>
                          </span>
                        </span>
                        <span className="mn" style={{ fontSize: 13, textAlign: 'right' }}>
                          {formatPricePerMillion(m.inputPerMillionMicros)}
                        </span>
                        <span className="mn" style={{ fontSize: 13, textAlign: 'right' }}>
                          {formatPricePerMillion(m.outputPerMillionMicros)}
                        </span>
                        <span className="mn col-24h" style={{ fontSize: 12, textAlign: 'right', color: chg.color }}>
                          {chg.text}
                        </span>
                      </Link>
                    );
                  })}
                </div>
                <div style={{ padding: '14px 22px', borderTop: line }}>
                  <ArrowLink href="/models">مشاهده کامل {toFaDigits(models.length)} مدل و قیمت‌ها</ArrowLink>
                </div>
              </div>

              <div style={{ flex: '1 1 520px', minWidth: 0, background: 'var(--vg-surface)', border: line, borderRadius: 22, padding: 22, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 22, margin: 0, fontWeight: 700 }}>ستون قهرمانان مدل‌ها</h3>
                  <span style={{ fontSize: 12, color: 'var(--vg-ink2)', border: '1px solid var(--vg-line2)', borderRadius: 6, padding: '3px 8px' }}>
                    برترین مدل‌ها · سهم برد این هفته
                  </span>
                </div>
                <div dir="ltr" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Colonnade entries={feed.topAgents} />
                </div>
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: line }}>
                  <ArrowLink href="/leaderboard">مشاهده لیدربورد کامل</ArrowLink>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── § 03 News (Strict Persian only) ──────────────────────────── */}
        {lead && (
          <section className="sec-pad" style={{ borderBottom: line }} aria-labelledby="today-fa">
            <div className="wrap">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 36 }}>
                <div>
                  <div className="lbl">§ ۰۳ — اخبار امروز هوش مصنوعی · {today}</div>
                  <h2 id="today-fa" style={{ fontSize: 'clamp(30px,3.8vw,48px)', lineHeight: 1.2, fontWeight: 700, margin: '12px 0 0' }}>
                    خبرهایی که <em className="hi">بازار مدل‌ها</em> را شکل می‌دهند
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                  <LanguageSwitch variant="link" targetLang="en" altHref="/news" langAttr="en" dir="ltr" className="mn pill" style={{ color: 'var(--vg-sand)' }}>
                    English Newsroom
                  </LanguageSwitch>
                  <ArrowLink href="/news/fa" style={{ fontSize: 15 }}>
                    تمام اخبار فارسی
                  </ArrowLink>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40 }}>
                <article className="st" style={{ flex: '1.5 1 460px', minWidth: 0 }}>
                  <Link href={`/news/${lead.slug}`} style={{ display: 'block', color: 'var(--vg-ink)' }}>
                    <div style={{ position: 'relative', aspectRatio: '16/10', borderRadius: 16, overflow: 'hidden', border: line, background: 'var(--vg-media-bg)' }}>
                      <img
                        src={articleImageUrl(lead.slug, lead.imageUrl)}
                        alt={lead.title}
                        loading="lazy"
                        decoding="async"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {lead.flag && (
                        <span style={badge(lead.flag)}>
                          {FA_FLAGS[lead.flag] ?? lead.flag}
                        </span>
                      )}
                    </div>
                    <div style={{ marginTop: 18, fontSize: 12, fontWeight: 600, color: 'var(--vg-orange-text)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span>{FA_CATS[lead.category] ?? lead.category}</span>
                      <span style={{ color: 'var(--vg-ink3)', fontWeight: 500 }}>· {faAgo(lead.publishedAt, now)}</span>
                    </div>
                    <h3
                      className="hl"
                      style={{
                        fontSize: 'clamp(24px,2.5vw,32px)',
                        lineHeight: 1.4,
                        margin: '10px 0',
                        fontWeight: 700,
                      }}
                    >
                      {lead.title}
                    </h3>
                    <p style={{ margin: '0 0 12px', color: 'var(--vg-ink2)', fontSize: 15.5, lineHeight: 1.8 }}>{lead.dek}</p>
                    <div style={{ fontSize: 12, color: 'var(--vg-ink3)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Avatar name={lead.author.name} color={lead.author.color} />
                      {lead.author.name} · {toFaDigits(lead.readingMinutes)} دقیقه مطالعه
                    </div>
                  </Link>
                </article>

                <div style={{ flex: '1 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  {secondary.map((n) => (
                    <article key={n.slug} className="st" style={{ padding: '0 0 20px', marginBottom: 20, borderBottom: line }}>
                      <Link href={`/news/${n.slug}`} style={{ display: 'flex', gap: 16, color: 'var(--vg-ink)', alignItems: 'center' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--vg-orange-text)', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span>{FA_CATS[n.category] ?? n.category}</span>
                            <span style={{ color: 'var(--vg-ink3)', fontWeight: 500 }}>· {faAgo(n.publishedAt, now)}</span>
                          </div>
                          <h3
                            className="hl"
                            style={{
                              fontSize: 18,
                              lineHeight: 1.48,
                              margin: '6px 0 8px',
                              fontWeight: 600,
                            }}
                          >
                            {n.title}
                          </h3>
                          <div style={{ fontSize: 12, color: 'var(--vg-ink3)' }}>
                            {n.author.name}
                          </div>
                        </div>
                        <div style={{ width: 112, height: 112, flexShrink: 0, borderRadius: 14, overflow: 'hidden', border: line, background: 'var(--vg-media-bg)' }}>
                          <img
                            src={articleImageUrl(n.slug, n.imageUrl)}
                            alt={n.title}
                            width={112}
                            height={112}
                            loading="lazy"
                            decoding="async"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </div>
                      </Link>
                    </article>
                  ))}
                </div>

                {rail.length > 0 && (
                  <aside style={{ flex: '1 1 280px', minWidth: 0 }} aria-label="اخبار بیشتر">
                    <div className="lbl" style={{ marginBottom: 6 }}>
                      § گزارش‌های بیشتر
                    </div>
                    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {rail.map((n, i) => (
                        <li key={n.slug}>
                          <Link
                            href={`/news/${n.slug}`}
                            style={{ display: 'grid', gridTemplateColumns: '32px 1fr', gap: 10, padding: '14px 0', borderBottom: line, color: 'var(--vg-ink)' }}
                          >
                            <span className="mn" aria-hidden="true" style={{ fontSize: 22, lineHeight: 1.2, color: 'var(--vg-orange-text)', fontWeight: 600 }}>
                              {toFaDigits(i + 1)}
                            </span>
                            <span>
                              <span style={{ display: 'block', fontSize: 16, lineHeight: 1.5, fontWeight: 600 }}>
                                {n.title}
                              </span>
                              <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, color: 'var(--vg-ink3)', marginTop: 6 }}>
                                <span>{FA_CATS[n.category] ?? n.category} · {faAgo(n.publishedAt, now)}</span>
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </aside>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── § 04 Tools ───────────────────────────────────────────────── */}
        <section className="sec-pad" style={{ borderBottom: line }} aria-labelledby="trending-fa">
          <div className="wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 36 }}>
              <div>
                <div className="lbl">§ ۰۴ — ابزارهای محبوب هفته</div>
                <h2 id="trending-fa" style={{ fontSize: 'clamp(30px,3.8vw,48px)', lineHeight: 1.2, fontWeight: 700, margin: '12px 0 0' }}>
                  ابزارهایی که توسعه‌دهندگان <em className="hi">رأی داده‌اند</em>
                </h2>
              </div>
              <ArrowLink href="/tools" style={{ fontSize: 15 }}>
                دایرکتوری کامل ابزارها
              </ArrowLink>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(260px,100%),1fr))', gap: 16 }}>
              {feed.trendingTools.slice(0, 4).map((t, i) => (
                <Link
                  key={t.slug}
                  href={`/tools/${t.slug}`}
                  className="lift"
                  style={{ background: 'var(--vg-surface)', border: line, borderRadius: 20, padding: 22, display: 'flex', flexDirection: 'column', gap: 14, color: 'var(--vg-ink)', minWidth: 0 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="mn" aria-hidden="true" style={{ fontSize: 32, lineHeight: 1, color: 'var(--vg-strong)', fontWeight: 700 }}>
                      ۰{toFaDigits(i + 1)}
                    </span>
                    <span className="mn" dir="ltr" style={{ fontSize: 12, color: 'var(--vg-green)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Icon name="up" size={14} />
                      {t.votes.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={46} radius={13} fontSize={22} />
                    <span>
                      <span style={{ display: 'block', fontWeight: 600, fontSize: 16 }}>{t.name}</span>
                      <span className="mn" style={{ display: 'block', fontSize: 12, color: 'var(--vg-ink3)' }}>
                        {TOOL_CATEGORY_LABELS_FA[t.category] ?? t.category} · <bdi dir="ltr">★ {t.rating.toFixed(1)}</bdi>
                      </span>
                    </span>
                  </div>
                  <p style={{ margin: 0, color: 'var(--vg-ink2)', fontSize: 14, lineHeight: 1.7 }}>{localizeTool(t, 'fa').tagline}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final CTA · با همه مدل‌ها بسازید ─────────────────────────── */}
        <section className="sec-pad" aria-labelledby="daily-token-fa">
          <div className="wrap">
            <div className="final-cta-card">
              <div
                aria-hidden="true"
                className="line-grid"
                style={{
                  position: 'absolute',
                  inset: 0,
                  WebkitMaskImage: 'linear-gradient(-90deg, transparent, #000)',
                  maskImage: 'linear-gradient(-90deg, transparent, #000)',
                }}
              />
              <div aria-hidden="true" className="final-cta-glow" />
              <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'center' }}>
                <div style={{ flex: '1.2 1 420px', minWidth: 0 }}>
                  <div className="lbl">§ شروع سریع و خبرنامه ویگاس</div>
                  <h2 id="daily-token-fa" style={{ fontSize: 'clamp(34px,4.5vw,58px)', lineHeight: 1.16, fontWeight: 800, margin: '14px 0 0' }}>
                    با همه مدل‌ها بسازید.
                    <br />
                    <span className="text-signal">مثل یکی پرداخت کنید.</span>
                  </h2>
                </div>
                <div style={{ flex: '1 1 360px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, fontSize: 14.5, color: 'var(--vg-ink2)' }}>
                    <span style={{ width: 34, height: 34, borderRadius: 999, background: 'var(--vg-green-soft)', color: 'var(--vg-green)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <Icon name="spark" size={16} />
                    </span>
                    <span>۵ دلار اعتبار هدیه هنگام ثبت‌نام — بدون نیاز به کارت.</span>
                  </div>
                  <NewsletterForm lang="fa" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter lang="fa" />
    </div>
  );
}

function badge(flag: string): CSSProperties {
  return {
    position: 'absolute',
    right: 14,
    top: 14,
    fontSize: 12,
    fontWeight: 600,
    padding: '3px 9px',
    borderRadius: 6,
    background: flag === 'Analysis' ? 'var(--vg-sand-fill)' : 'var(--vg-orange)',
    color: 'var(--vg-on-orange)',
  };
}
