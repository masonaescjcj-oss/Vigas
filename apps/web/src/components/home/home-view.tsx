import Link from 'next/link';
import { cacheLife, cacheTag } from 'next/cache';
import { formatCompact, formatPricePerMillion, timeAgo, type ToolItem } from '@vigas/core';
import { shortName } from '@/components/colonnade';
import { CopyButton } from '@/components/copy-button';
import { LanguageSwitch } from '@/components/language-switch';
import { Pillar, rankTone } from '@/components/premium/pillar';
import { QuickMenu } from '@/components/premium/quick-menu';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Icon, JsonLd, LogoMark, OrgMark, ToolMark } from '@/components/ui';
import { getHomeFeed, getLeaderboardData, getModels, getNews, getTools } from '@/lib/data';
import { articleImageUrl, toolImageUrl } from '@/lib/media';
import { organizationLd, websiteLd } from '@/lib/seo';
import { TOOL_CATEGORY_LABELS_FA } from '@/lib/seo-catalog';
import { localizeTool } from '@/lib/tools-fa';
import { toolsHref } from '@/lib/tool-urls';

type Lang = 'en' | 'fa';

const NEWS_CATS_FA: Record<string, string> = {
  Models: 'مدل‌ها',
  Agents: 'ایجنت‌ها',
  Analysis: 'تحلیل',
  Policy: 'سیاست‌گذاری',
  Hardware: 'سخت‌افزار',
  Funding: 'سرمایه‌گذاری',
  Tools: 'ابزارها',
};

const toFaDigits = (value: string | number) => String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

const COPY = {
  en: {
    kicker: 'Fastest API. Lowest cost per token.',
    h1: ['One key.', 'Every mind.'],
    lead: (n: string) => `${n} frontier models behind one OpenAI-compatible endpoint, at direct lab prices with automatic failover.`,
    chat: 'Open chat',
    key: 'Get API key',
    hallLabel: 'Top models by win share',
    rank: 'Rank',
    hallCaption: 'Each column’s height is that model’s overall win share.',
    board: 'Full leaderboard',
    orbitTitle: ['If one goes down,', 'the next one answers.'],
    orbitText: 'Requests hit one key and Vigas routes them to a healthy provider.',
    priceTitle: ['Direct lab', 'pricing'],
    priceText: 'Input and output, US dollars per million tokens.',
    allModels: (n: string) => `See all ${n} models`,
    codeTitle: ['Change one line.', 'Keep everything else.'],
    checks: [
      ['OpenAI SDK compatible', 'Python, Node, Cursor and Cline work with no other change.'],
      ['$5.00 free credit', 'On signup, no card required.'],
      ['One wallet for everything', 'Prepaid credit and a clear cost on every request.'],
    ],
    copyCode: 'Copy code',
    copied: 'Copied',
    toolsTitle: (n: string) => [`${n} tools,`, 'ranked by builders'],
    allTools: 'All tools',
    shotAlt: (name: string) => `${name} interface`,
    newsTitle: ['The news that', 'moves the models'],
    allNews: 'Newsroom',
    moreNews: 'More stories',
    minutes: (n: number) => `${n} min read`,
    ctaTitle: 'Start with $5 free.',
    ctaText: 'No card required.',
    ctaButton: 'Create account',
    platformTitle: ['Four pillars.', 'One key, lowest rates.'],
    platformText: 'Compare frontier rankings on the live leaderboard, read bilingual AI dispatches, inspect curated apps, and ship on the fastest pass-through API gateway.',
    pillars: (labs: string, sessions: string, tools: string) => [
      { href: '/models', label: 'API Gateway', title: 'Every frontier model behind one endpoint.', text: `Prepaid credits, wholesale provider prices passed through with zero hidden fees, and automatic edge fallbacks across ${labs} labs.` },
      { href: '/leaderboard', label: 'Leaderboard', title: 'Rankings from real work.', text: `Win share from ${sessions} real gateway sessions and verified benchmarks — updated continuously.` },
      { href: '/news', label: 'AI News', title: 'The news that moves the models.', text: 'Original English reporting and dedicated Persian newsroom briefs backed by router telemetry.' },
      { href: '/tools', label: 'Tools', title: `${tools} tools, ranked by builders.`, text: 'What’s new, what’s trending and what’s actually worth paying for.' },
    ],
    trending: 'Trending tools',
  },
  fa: {
    kicker: 'ویگاس؛ سریع‌ترین API. ارزان‌ترین نرخ توکن.',
    h1: ['یک کلید.', 'همه‌ی مغزها.'],
    lead: (n: string) => `${n} مدل پیشتاز از یک آدرس سازگار با OpenAI، با قیمت خود آزمایشگاه و Failover خودکار.`,
    chat: 'ورود به چت',
    key: 'دریافت کلید',
    hallLabel: 'برترین مدل‌ها بر اساس سهم برد',
    rank: 'رتبه',
    hallCaption: 'ارتفاع هر ستون، سهم برد همان مدل در رتبه‌بندی کلی است.',
    board: 'مشاهده‌ی بنچمارک کامل',
    orbitTitle: ['اگر یکی قطع شود،', 'بعدی جواب می‌دهد.'],
    orbitText: 'درخواست به یک کلید می‌رسد و ویگاس آن را به ارائه‌دهنده‌ی سالم می‌رساند.',
    priceTitle: ['تعرفه‌ی', 'مستقیم آزمایشگاه'],
    priceText: 'ورودی و خروجی، دلار به‌ازای هر یک میلیون توکن.',
    allModels: (n: string) => `دیدن هر ${n} مدل`,
    codeTitle: ['فقط یک خط را', 'عوض کنید.'],
    checks: [
      ['سازگار با SDK اوپن‌ای‌آی', 'پایتون، نود، Cursor و Cline بدون تغییر دیگر کار می‌کنند.'],
      ['۵ دلار اعتبار هدیه', 'هنگام ثبت‌نام و بدون نیاز به کارت بانکی.'],
      ['یک کیف‌پول برای همه', 'اعتبار پیش‌پرداخت و هزینه‌ی شفاف هر درخواست.'],
    ],
    copyCode: 'کپی کد',
    copied: 'کپی شد',
    toolsTitle: (n: string) => [`${n} ابزار،`, 'با رأی سازندگان'],
    allTools: 'همه‌ی ابزارها',
    shotAlt: (name: string) => `نمای ${name}`,
    newsTitle: ['خبرهایی که', 'بازار مدل‌ها را شکل می‌دهند'],
    allNews: 'همه‌ی خبرها',
    moreNews: 'خبرهای بیشتر',
    minutes: (n: number) => `${toFaDigits(n)} دقیقه مطالعه`,
    ctaTitle: 'با ۵ دلار هدیه شروع کنید.',
    ctaText: 'بدون نیاز به کارت بانکی.',
    ctaButton: 'ساخت حساب',
    platformTitle: ['چهار بخش کلیدی.', 'یک حساب و کمترین تعرفه.'],
    platformText: 'عملکرد واقعی مدل‌ها را در لیدربورد مقایسه کنید، اخبار تحلیل‌شده هوش مصنوعی را بخوانید، بهترین ابزارها را بشناسید و با ارزان‌ترین API به تولید بروید.',
    pillars: (_labs: string, sessions: string, tools: string) => [
      { href: '/models', label: 'گیت‌وی API سریع و ارزان', title: 'همه مدل‌های برتر پشت یک آدرس API.', text: 'شارژ اعتباری شفاف، انتقال دقیق تعرفه اصلی آزمایشگاه‌ها بدون کارمزد پنهان، و Failover خودکار در چند میلی‌ثانیه.' },
      { href: '/leaderboard', label: 'لیدربورد زنده مدل‌ها', title: 'رتبه‌بندی بر پایه آزمون واقعی.', text: `سهم برد از ${sessions} نشست واقعی گیت‌وی و ارزیابی‌های معتبر.` },
      { href: '/news/fa', label: 'اخبار فارسی هوش مصنوعی', title: 'اخباری که بازار مدل‌ها را تکان می‌دهد.', text: 'گزارش‌های تحلیلی اختصاصی به زبان فارسی با اتصال مستقیم به آمار تعرفه و رتبه‌بندی ویگاس.' },
      { href: '/fa/tools', label: 'دایرکتوری ابزارهای AI', title: `${tools} ابزار برتر، با رأی سازندگان.`, text: 'معرفی و مقایسه ابزارهای کدنویسی، تصویر، ویدیو، صدا و پژوهش با آیکون و تصویر واقعی.' },
    ],
    trending: 'ابزارهای داغ',
  },
} as const;

/** Providers drawn around the router, left to right. */
const ORBIT: Array<[label: string, org: string]> = [
  ['Claude', 'Anthropic'],
  ['GPT', 'OpenAI'],
  ['Gemini', 'Google'],
  ['DeepSeek', 'DeepSeek'],
  ['Llama', 'Meta'],
  ['Grok', 'xAI'],
  ['Kimi', 'Moonshot'],
];

function Orbit() {
  const w = 560;
  const h = 400;
  const cx = w / 2;
  const cy = h - 66;
  const nodes = ORBIT.map(([label, org], i) => {
    const t = Math.PI * (1 - i / (ORBIT.length - 1));
    return { label, org, x: cx + w * 0.42 * Math.cos(t), y: cy - (h - 142) * Math.sin(t) };
  });
  const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
  return (
    <div className="vp-orbit" dir="ltr">
      <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} fill="none">
        <g stroke="rgba(255,122,69,.6)" strokeWidth="1.5">
          {nodes.map((n) => (
            <path
              key={n.label}
              d={`M${cx} ${cy}Q${((cx + n.x) / 2 + (n.x - cx) * 0.22).toFixed(1)} ${((cy + n.y) / 2 + 30).toFixed(1)} ${n.x.toFixed(1)} ${n.y.toFixed(1)}`}
            />
          ))}
        </g>
        <circle cx={cx} cy={cy} r="58" stroke="rgba(255,122,69,.35)" />
        <circle cx={cx} cy={cy} r="74" stroke="rgba(255,122,69,.16)" />
      </svg>
      {nodes.map((n) => (
        <span key={n.label} style={{ left: pct(n.x, w), top: pct(n.y, h) }}>
          {n.label}
          <OrgMark org={n.org} size={56} radius={15} fontSize={22} style={{ width: 'clamp(36px,9vw,56px)', height: 'clamp(36px,9vw,56px)', marginBottom: 'calc(clamp(36px,9vw,56px) / -2)' }} />
        </span>
      ))}
      <span className="hub" style={{ left: pct(cx, w), top: pct(cy, h) }}>
        <LogoMark size={28} />
      </span>
    </div>
  );
}

/** Up to five tools with a screenshot, one per category first so the wall looks varied. */
function mosaicTools(tools: ToolItem[]): ToolItem[] {
  const withShot = tools.filter((t) => toolImageUrl(t.slug, t.imageUrl));
  const seen = new Set<string>();
  const first = withShot.filter((t) => !seen.has(t.category) && seen.add(t.category));
  return [...first, ...withShot.filter((t) => !first.includes(t))].slice(0, 5);
}

export async function HomeView({ lang }: { lang: Lang }) {
  'use cache';
  cacheLife('content');
  cacheTag('news', 'leaderboard', 'models', 'tools');

  const isFa = lang === 'fa';
  const c = COPY[lang];
  const num = (v: number) => (isFa ? toFaDigits(v) : String(v));
  const [feed, models, news, tools, board] = await Promise.all([
    getHomeFeed({ lang }),
    getModels(),
    getNews({ lang, limit: 9 }),
    getTools({ sort: 'votes' }),
    getLeaderboardData('overall'),
  ]);
  const now = new Date();
  const leaders = feed.topAgents.slice(0, 6);
  const maxShare = Math.max(...leaders.map((e) => e.winRate), 1);
  const [lead, ...restNews] = news.items;
  const stories = restNews.slice(0, 4);
  const more = restNews.slice(4, 8);
  const shots = mosaicTools(tools);
  const [toolsHead, toolsAccent] = c.toolsTitle(num(tools.length));
  const labs = new Set(models.map((m) => m.org)).size;
  const pillars = c.pillars(num(labs), formatCompact(board.totalSessions), num(tools.length));
  const trending = feed.trendingTools.slice(0, 6);

  const category = (value: string) => (isFa ? (NEWS_CATS_FA[value] ?? value) : value);
  const age = (n: (typeof news.items)[number]) => {
    const t = timeAgo(n.publishedAt, now);
    if (!isFa) return t === 'now' ? t : `${t} ago`;
    const m = /^(\d+)\s*(min|m|h|d|w)$/i.exec(t);
    if (!m) return t === 'now' ? 'هم‌اکنون' : t;
    const units: Record<string, string> = { min: 'دقیقه پیش', m: 'دقیقه پیش', h: 'ساعت پیش', d: 'روز پیش', w: 'هفته پیش' };
    return `${toFaDigits(m[1]!)} ${units[m[2]!.toLowerCase()] ?? ''}`;
  };

  const page = (
    <>
      <JsonLd data={[organizationLd(lang), websiteLd(lang)]} />
      <SiteHeader active="home" lang={lang} ticker={false} />
      <main id="main">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="vp-hero vp-hero-home">
          <div className="vp-wrap vp-hero-grid">
            <div className="vp-hero-copy">
              <h1 className="vp-h1">
                <span className="vp-over">{c.kicker}</span>{' '}
                {c.h1[0]}
                <br />
                <span className="vp-fire">{c.h1[1]}</span>
              </h1>
              <p className="vp-lead" style={{ maxWidth: 440, marginTop: 22 }}>
                {c.lead(num(models.length))}
              </p>
              <div className="vp-cta-row">
                <Link href="/chat" className="vp-btn vp-btn-go">
                  {c.chat}
                </Link>
                <Link href="/signup?next=/dashboard%23keys" className="vp-btn vp-btn-ghost">
                  {c.key}
                </Link>
              </div>
            </div>
            <ol className="vp-hall" aria-label={c.hallLabel}>
              {leaders.map((e, i) => (
                <li key={e.modelId} data-rank={i + 1}>
                  <Link href="/leaderboard">
                    <OrgMark org={e.org} size={56} radius={15} fontSize={24} />
                    <span className="mn val" dir="ltr">
                      {e.winRate.toFixed(2)}%
                    </span>
                    <span className="name" dir="ltr">
                      <span>
                        <span className="sr-only">
                          {c.rank} {num(i + 1)}:{' '}
                        </span>
                        {shortName(e.name)}
                      </span>
                    </span>
                    <Pillar height={Math.max(40, Math.round((e.winRate / maxShare) * 340))} tone={rankTone(i)} fade />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          <div className="vp-caption">
            <div className="vp-wrap">
              <span>{c.hallCaption}</span>
              <Link href="/leaderboard" className="vp-link">
                {c.board}
                <Icon name="arrow" size={16} className="vp-flip" />
              </Link>
            </div>
          </div>
        </section>

        <QuickMenu lang={lang} />

        {/* ── Failover and prices ──────────────────────────────────────── */}
        <section className="vp-sec vp-wrap">
          <div className="vp-duo">
            <div className="vp-card vp-card-lg vp-grid-bg">
              <h2 className="vp-h3">
                {c.orbitTitle[0]} <span className="vp-sand">{c.orbitTitle[1]}</span>
              </h2>
              <p className="vp-lead" style={{ fontSize: 16, maxWidth: 440 }}>
                {c.orbitText}
              </p>
              <Orbit />
            </div>
            <div className="vp-card vp-card-lg vp-prices">
              <h2 className="vp-h3">
                {c.priceTitle[0]} <span className="vp-sand">{c.priceTitle[1]}</span>
              </h2>
              <p className="vp-lead" style={{ fontSize: 16, marginBottom: 12 }}>
                {c.priceText}
              </p>
              {feed.prices.slice(0, 4).map((m) => (
                <Link key={m.id} href={`/models?q=${encodeURIComponent(m.id)}`} className="vp-price">
                  <OrgMark org={m.org} size={46} radius={13} fontSize={20} />
                  <span className="who">
                    <b dir="ltr" style={{ textAlign: isFa ? 'right' : undefined }}>
                      {m.name}
                    </b>
                    <span className="mn" dir="ltr" style={{ textAlign: isFa ? 'right' : undefined }}>
                      {m.id}
                    </span>
                  </span>
                  <span className="mn cost" dir="ltr">
                    {formatPricePerMillion(m.inputPerMillionMicros)} <span style={{ color: 'var(--vg-ink3)' }}>/</span>{' '}
                    {formatPricePerMillion(m.outputPerMillionMicros)}
                  </span>
                </Link>
              ))}
              <Link href="/models" className="vp-btn vp-btn-ghost" style={{ marginTop: 'auto' }}>
                {c.allModels(num(models.length))}
              </Link>
            </div>
          </div>
        </section>

        {/* ── One line of code ─────────────────────────────────────────── */}
        <section className="vp-sec vp-wrap">
          <div className="vp-split">
            <div>
              <h2 className="vp-h2">
                {c.codeTitle[0]}
                <br />
                <span className="vp-fire">{c.codeTitle[1]}</span>
              </h2>
              <ul className="vp-checks">
                {c.checks.map(([head, desc]) => (
                  <li key={head}>
                    <Icon name="check" size={20} />
                    <span>
                      <b>{head}</b>
                      <span>{desc}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="vp-code" dir="ltr">
              <div className="vp-code-bar">
                <i style={{ background: '#ff5f57' }} />
                <i style={{ background: '#febc2e' }} />
                <i style={{ background: '#28c840' }} />
                <span className="mn" style={{ marginInlineStart: 'auto' }}>
                  main.py
                </span>
                <CopyButton text={CODE_SAMPLE} label={c.copyCode} copiedText={c.copied} />
              </div>
              <pre className="mn">
                <span className="k">from</span> openai <span className="k">import</span> OpenAI
                {'\n\n'}client = OpenAI({'\n'}
                <span className="hl">
                  {'  '}base_url=<span className="s">&quot;https://vigas.app/api/v1&quot;</span>,
                </span>
                {'\n  '}api_key=<span className="s">&quot;sk-vg-v1-••••••••&quot;</span>,{'\n'}){'\n\n'}
                client.chat.completions.create({'\n  '}model=<span className="s">&quot;google/gemini-4-hydrogen&quot;</span>,{'\n  '}
                messages=[{'{'}&quot;role&quot;: &quot;user&quot;, &quot;content&quot;: &quot;Hello Vigas!&quot;{'}'}],{'\n'})
              </pre>
            </div>
          </div>
        </section>

        {/* ── Platform ─────────────────────────────────────────────────── */}
        <section className="vp-sec vp-wrap" aria-labelledby="platform">
          <div className="vp-head">
            <h2 id="platform" className="vp-h2">
              {c.platformTitle[0]} <span className="vp-sand">{c.platformTitle[1]}</span>
            </h2>
            <p className="vp-lead" style={{ maxWidth: 440 }}>
              {c.platformText}
            </p>
          </div>
          <div className="vp-platform">
            {pillars.map((p, i) => (
              <Link key={p.href} href={p.href} className="vp-card vp-hover">
                <span className="col">
                  <Pillar height={92} tone={rankTone(i)} fade pitch={11} />
                </span>
                <span className="label">{p.label}</span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Tools ────────────────────────────────────────────────────── */}
        <section className="vp-sec vp-band" style={{ marginTop: 'clamp(56px,8vw,120px)', paddingBlock: 'clamp(48px,7vw,104px)' }} aria-labelledby="home-tools">
          <div className="vp-wrap">
            <div className="vp-head">
              <h2 id="home-tools" className="vp-h2">
                {toolsHead} <span className="vp-sand">{toolsAccent}</span>
              </h2>
              <Link href={toolsHref(lang)} className="vp-btn vp-btn-ghost vp-btn-sm">
                {c.allTools}
              </Link>
            </div>
            <div className="vp-mosaic">
              {shots.map((t, i) => (
                <Link key={t.slug} href={toolsHref(lang, `/${t.slug}`)} className={`vp-card vp-shot${i === 0 ? ' big' : ''}`}>
                  <img src={toolImageUrl(t.slug, t.imageUrl)!} alt={c.shotAlt(t.name)} width={640} height={400} loading="lazy" decoding="async" />
                  <span className="vp-shot-meta">
                    <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={44} radius={12} fontSize={20} />
                    <span className="who">
                      <b dir="ltr" style={{ textAlign: isFa ? 'right' : undefined }}>
                        {t.name}
                      </b>
                      <span>{isFa ? (TOOL_CATEGORY_LABELS_FA[t.category] ?? t.category) : t.category}</span>
                    </span>
                    <span className="mn vp-star" dir="ltr">
                      <Icon name="star" size={14} />
                      {t.rating.toFixed(1)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
            <h3 className="vp-h3" style={{ marginTop: 40 }}>
              {c.trending}
            </h3>
            <ul className="vp-trending">
              {trending.map((t) => (
                <li key={t.slug}>
                  <Link href={toolsHref(lang, `/${t.slug}`)}>
                    <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={44} radius={12} fontSize={19} />
                    <span>
                      <b dir="ltr">{t.name}</b>
                      <span>{localizeTool(t, lang).tagline}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── News ─────────────────────────────────────────────────────── */}
        {lead && (
          <section className="vp-sec vp-wrap" aria-labelledby="home-news">
            <div className="vp-head">
              <h2 id="home-news" className="vp-h2">
                {c.newsTitle[0]} <span className="vp-sand">{c.newsTitle[1]}</span>
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
                {!isFa && (
                  <LanguageSwitch variant="link" targetLang="fa" altHref="/news/fa" langAttr="fa" dir="rtl" className="fa-ui vp-link" style={{ color: 'var(--vg-sand)' }}>
                    نسخه فارسی اخبار
                  </LanguageSwitch>
                )}
                <Link href={isFa ? '/news/fa' : '/news'} className="vp-btn vp-btn-ghost vp-btn-sm">
                  {c.allNews}
                </Link>
              </div>
            </div>
            <div className="vp-news">
              <Link href={`/news/${lead.slug}`} className="vp-card vp-lead-story">
                <img src={articleImageUrl(lead.slug, lead.imageUrl)} alt={lead.title} loading="lazy" decoding="async" />
                <div>
                  <span className="vp-kicker" style={{ color: '#e3b65c' }}>
                    {category(lead.category)} · {age(lead)}
                  </span>
                  <h3>{lead.title}</h3>
                  <p>{lead.dek}</p>
                </div>
              </Link>
              <div className="vp-story-list">
                {stories.map((n) => (
                  <Link key={n.slug} href={`/news/${n.slug}`} className="vp-card vp-story">
                    <img src={articleImageUrl(n.slug, n.imageUrl)} alt="" width={128} height={100} loading="lazy" decoding="async" />
                    <span style={{ minWidth: 0 }}>
                      <span className="vp-kicker">
                        {category(n.category)} · {c.minutes(n.readingMinutes)}
                      </span>
                      <h3>{n.title}</h3>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            {more.length > 0 && (
              <ul className="vp-more" aria-label={c.moreNews}>
                {more.map((n) => (
                  <li key={n.slug}>
                    <Link href={`/news/${n.slug}`}>{n.title}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* ── Closing call to action ───────────────────────────────────── */}
        <section className="vp-sec vp-wrap" aria-labelledby="home-cta">
          <div className="vp-cta">
            <div className="vp-cta-copy">
              <h2 id="home-cta" className="vp-h2">
                {c.ctaTitle}
              </h2>
              <p>{c.ctaText}</p>
              <Link href="/signup?next=/dashboard" className="vp-btn vp-btn-solid">
                {c.ctaButton}
              </Link>
            </div>
            <div className="vp-columns" aria-hidden="true">
              {[310, 236, 178, 130].map((h) => (
                <span key={h}>
                  <Pillar height={h} tone="fire" />
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );

  return isFa ? (
    <div dir="rtl" lang="fa" className="fa-ui">
      {page}
    </div>
  ) : (
    page
  );
}

const CODE_SAMPLE = `from openai import OpenAI

client = OpenAI(
  base_url="https://vigas.app/api/v1",
  api_key="sk-vg-v1-••••••••",
)

client.chat.completions.create(
  model="google/gemini-4-hydrogen",
  messages=[{"role": "user", "content": "Hello Vigas!"}],
)`;
