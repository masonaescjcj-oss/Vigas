import Link from 'next/link';
import { cacheLife, cacheTag } from 'next/cache';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { TOOL_CATEGORIES, type ToolCategory, type ToolItem } from '@vigas/core';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { CopyButton } from '@/components/copy-button';
import { Pillar, rankTone } from '@/components/premium/pillar';
import { faDigits, PRICING_FA, ToolBadges, toRoman } from '@/components/tools/tool-bits';
import { ToolsDirectory } from '@/components/tools/tools-directory';
import { ToolVote } from '@/components/tools/vote-button';
import { Breadcrumb, Icon, JsonLd, ToolMark } from '@/components/ui';
import { getToolBySlug, getTools } from '@/lib/data';
import { absoluteUrl } from '@/lib/env';
import { toolImageUrl } from '@/lib/media';
import { breadcrumbLd, faqLd } from '@/lib/seo';
import {
  getToolDetailFaq,
  getToolsDirectoryFaq,
  NEWS_CATEGORY_LABELS_FA,
  TOOL_CATEGORY_LABELS_FA,
  TOOL_CATEGORY_SEO,
  TOOL_CATEGORY_SEO_FA,
  TOOL_COLLECTIONS,
  TOOL_COLLECTIONS_FA,
  type ToolCollectionSlug,
} from '@/lib/seo-catalog';
import { localizeTool, toolNameFa } from '@/lib/tools-fa';
import { toolsHref } from '@/lib/tool-urls';

const APP_CATEGORY: Record<string, string> = {
  Agents: 'DeveloperApplication',
  Coding: 'DeveloperApplication',
  Research: 'ReferenceApplication',
  Image: 'MultimediaApplication',
  Video: 'MultimediaApplication',
  Audio: 'MultimediaApplication',
  Productivity: 'BusinessApplication',
};

const host = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function LangShell({ lang, children }: { lang: 'en' | 'fa'; children: ReactNode }) {
  if (lang === 'fa') {
    return (
      <div dir="rtl" lang="fa" className="fa-ui">
        {children}
      </div>
    );
  }
  return <>{children}</>;
}

/** The three most upvoted tools on columns: second, first, third. */
function Podium({ tools, lang }: { tools: ToolItem[]; lang: 'en' | 'fa' }) {
  const [first, second, third] = tools;
  if (!first || !second || !third) return null;
  const places: Array<[ToolItem, rank: number, height: number]> = [
    [second, 2, 310],
    [first, 1, 370],
    [third, 3, 270],
  ];
  return (
    <div className="vp-podium">
      {places.map(([t, rank, height]) => (
        <Link key={t.slug} href={toolsHref(lang, `/${t.slug}`)} data-rank={rank}>
          <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={rank === 1 ? 100 : 84} radius={24} fontSize={36} />
          <b dir="ltr">{t.name}</b>
          <span className="mn votes">▲ {t.votes.toLocaleString('en-US')}</span>
          <span className="col">
            <Pillar height={height} tone={rank === 1 ? 'fire' : 'sand'} fade pitch={16} />
            <span className="place">{toRoman(rank)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export async function ToolsIndexView({ lang = 'en' }: { lang?: 'en' | 'fa' } = {}) {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools');

  const isFa = lang === 'fa';
  const tools = await getTools({ sort: 'votes' });
  const homeHref = isFa ? '/fa' : '/';
  const homeLabel = isFa ? 'ویگاس' : 'Home';
  const toolsLabel = isFa ? 'ابزارهای هوش مصنوعی' : 'AI Tools';

  const collections: Array<{ t: string; d: string; href: string; items: ToolItem[]; hot?: boolean }> = [
    {
      t: isFa ? 'رایگان‌ها' : 'Free to start',
      d: isFa ? 'بدون هزینه‌ی اشتراک' : 'No subscription needed',
      href: toolsHref(lang, '/collection/free'),
      items: tools.filter((t) => t.pricing !== 'Paid'),
    },
    {
      t: isFa ? 'سازگار با API ویگاس' : 'Works with the Vigas API',
      d: isFa ? 'یک کلید برای همه‌ی این‌ها' : 'One key for all of them',
      href: toolsHref(lang, '/collection/vigas-api'),
      items: tools.filter((t) => t.runsOnVigas),
      hot: true,
    },
    {
      t: isFa ? 'تازه‌رسیده‌ها' : 'New arrivals',
      d: isFa ? 'جدیدترین ابزارهای فهرست' : 'The latest additions',
      href: toolsHref(lang, '/collection/new'),
      items: tools.filter((t) => t.isNew),
    },
  ];
  const faqItems = getToolsDirectoryFaq(tools, lang);

  return (
    <LangShell lang={lang}>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: homeLabel, path: homeHref },
            { name: toolsLabel, path: toolsHref(lang) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: isFa ? 'بهترین ابزارهای هوش مصنوعی ۲۰۲۶ | ویگاس' : 'Best AI tools of 2026 | Vigas',
            inLanguage: lang,
            description: isFa
              ? 'فهرست جامع و بررسی تخصصی بهترین ابزارهای کدنویسی، پژوهش، اتوماسیون، تصویر، ویدیو، صوت و ایجنت‌های هوش مصنوعی در ویگاس با رأی توسعه‌دهندگان.'
              : 'Curated directory of AI coding, research, workflow automation, image, video, audio, and agent apps ranked by builder upvotes on Vigas.',
            url: absoluteUrl(toolsHref(lang)),
            mainEntity: {
              '@type': 'ItemList',
              name: isFa ? 'دایرکتوری ابزارهای هوش مصنوعی ویگاس' : 'Vigas AI tools directory',
              numberOfItems: tools.length,
              itemListElement: tools.map((t, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: absoluteUrl(toolsHref(lang, `/${t.slug}`)),
                name: t.name,
              })),
            },
          },
          faqLd(faqItems),
        ]}
      />
      <SiteHeader active="tools" lang={lang} />
      <main id="main">
        <ToolsDirectory
          layout="index"
          tools={tools}
          categories={TOOL_CATEGORIES}
          lang={lang}
          hero={
            <>
              <Breadcrumb lang={lang} items={[{ name: homeLabel, href: homeHref }, { name: toolsLabel }]} />
              <h1 className="vp-h1" style={{ marginTop: 18 }}>
                <span className="vp-over">{isFa ? 'دایرکتوری ابزارهای هوش مصنوعی' : 'AI tools directory'}</span>{' '}
                {isFa ? 'ابزار درست را' : 'Find the right'}
                <br />
                <span className="vp-sand">{isFa ? 'پیدا کنید.' : 'tool.'}</span>
              </h1>
              <p className="vp-lead" style={{ maxWidth: 560 }}>
                {isFa
                  ? 'بهترین ابزارهای هوش مصنوعی ۲۰۲۶ را در دسته‌های کدنویسی، ایجنت‌ها و اتوماسیون، پژوهش، تولید تصویر، ویدیو، صوت و بهره‌وری مقایسه کنید. هر ابزار در ویگاس با تصویر واقعی محیط کار، مدل قیمت‌گذاری شفاف و سازگاری با API ویگاس معرفی شده است.'
                  : 'Compare the best AI tools of 2026 across coding editors, workflow agents, research engines, image studios, video, audio, and productivity—complete with verified screenshots, pricing tiers, and Vigas API compatibility.'}{' '}
                <a href="#submit" className="vp-link" style={{ paddingBlock: 0 }}>
                  {isFa ? 'ثبت ابزار جدید' : 'Submit a tool'}
                </a>
              </p>
            </>
          }
          aside={<Podium tools={tools.slice(0, 3)} lang={lang} />}
        />

        <section className="vp-sec vp-wrap" aria-label={isFa ? 'مجموعه‌ها' : 'Collections'}>
          <div className="vp-collections">
            {collections.map((c) => (
              <Link key={c.href} href={c.href} className={`vp-card${c.hot ? ' hot' : ''}`}>
                <b>{c.t}</b>
                <span>{c.d}</span>
                <span className="icons" aria-hidden="true">
                  {c.items.slice(0, 4).map((t) => (
                    <ToolMark key={t.slug} slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={46} radius={13} fontSize={20} />
                  ))}
                </span>
              </Link>
            ))}
          </div>
          <nav aria-label={isFa ? 'مرور ابزارها بر اساس دسته' : 'Browse tools by category'} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 20 }}>
            {TOOL_CATEGORIES.map((c) => (
              <Link key={c} href={toolsHref(lang, `/category/${c.toLowerCase()}`)} className="tag">
                {isFa ? `ابزارهای ${TOOL_CATEGORY_LABELS_FA[c]}` : `${c} tools`}
              </Link>
            ))}
            <Link href={toolsHref(lang, '/collection/free')} className="tag">
              {isFa ? 'ابزارهای رایگان هوش مصنوعی' : 'Free AI tools'}
            </Link>
            <Link href={toolsHref(lang, '/collection/vigas-api')} className="tag">
              {isFa ? 'اپ‌های API ویگاس' : 'Vigas API apps'}
            </Link>
            <Link href={toolsHref(lang, '/collection/new')} className="tag">
              {isFa ? 'معرفی‌های تازه' : 'New launches'}
            </Link>
          </nav>
        </section>

        <div className="vp-wrap vp-sec">
        {/* Collapsible Comprehensive SEO Buying Guide */}
        <section aria-labelledby="tools-seo-guide" style={{ padding: '44px 0', borderTop: '1px solid var(--vg-line)' }}>
          <h2
            id="tools-seo-guide"
            className="sf"
            style={{
              fontSize: isFa ? 'clamp(24px,2.6vw,34px)' : 'clamp(26px,2.8vw,38px)',
              margin: '8px 0 12px',
              lineHeight: isFa ? 1.25 : 1.06,
              letterSpacing: isFa ? 0 : '-.02em',
              fontWeight: isFa ? 700 : 400,
            }}
          >
            {isFa ? (
              <>
                چطور بهترین <em className="hi">ابزار هوش مصنوعی</em> را انتخاب کنیم؟
              </>
            ) : (
              <>
                How to choose the right <em className="hi">AI tools</em> in 2026.
              </>
            )}
          </h2>
          <p style={{ margin: '0 0 20px', fontSize: 15, lineHeight: isFa ? 1.85 : 1.65, color: 'var(--vg-ink2)', maxWidth: 820 }}>
            {isFa
              ? `دایرکتوری ابزارهای هوش مصنوعی ویگاس شامل ${tools.length} محصول منتخب در هفت دسته کلیدی است. برای جلوگیری از پرداخت اشتراک‌های تکراری، در هر بخش مشخص کرده‌ایم کدام ابزارها رایگان یا متن‌باز هستند و کدام‌یک مستقیماً با کلید API ویگاس و نرخ مستقیم آزمایشگاه کار می‌کنند.`
              : `The Vigas AI directory tracks ${tools.length} verified applications across seven core categories. Every listing documents transparent pricing, real product screenshots, and whether the app supports Bring-Your-Own-Key (BYOK) routing through the Vigas OpenAI-compatible gateway.`}
          </p>

          <div style={{ display: 'grid', gap: 10 }}>
            {(isFa
              ? [
                  {
                    q: 'بهترین ابزارهای کدنویسی و برنامه‌نویسی هوش مصنوعی (IDE و ترمینال)',
                    a: 'اگر به دنبال محیط توسعه کامل هستید، Cursor و Windsurf بهترین تجربه تکمیل کد و ویرایش چندفایلی را ارائه می‌دهند. برای برنامه‌نویسان ترمینال و متن‌باز، Claude Code، Aider، Cline، OpenCode و Kilo Code کنترل کامل روی تغییرات Git و اجرای تست‌ها دارند و بسیاری از آن‌ها با کلید API ویگاس (https://vigas.app/api/v1) بدون کارمزد اضافه کار می‌کنند.',
                  },
                  {
                    q: 'ابزارهای اتوماسیون، ساخت ایجنت و چت سازمانی (n8n، Dify و Open WebUI)',
                    a: 'برای ساخت ایجنت‌های خودکار متصل به دیتابیس، تلگرام، ایمیل و سیستم‌های RAG، ابزارهای متن‌باز n8n و Dify استاندارد سال ۲۰۲۶ هستند. اگر یک رابط چت اختصاصی و امن برای تیم خود می‌خواهید، Open WebUI را روی سرور شخصی نصب کنید و با اتصال کلید API ویگاس به بیش از ۲۵ مدل پیشتاز (کلود، جمنای، دیپ‌سیک و GPT) دسترسی یکپارچه بدهید.',
                  },
                  {
                    q: 'دستیارهای پژوهش، تحلیل اسناد و جستجوی استنادی',
                    a: 'برای تحقیق سریع با ارجاع به منابع زنده وب، Perplexity بهترین انتخاب است. برای تحلیل فایل‌های PDF حجیم، مقالات علمی و ساخت پادکست خلاصه، NotebookLM و Claude عملکرد بی‌رقیبی دارند و DeepSeek بهترین نسبت کیفیت به هزینه را در استدلال عمیق و فارسی‌نویسی ارائه می‌دهد.',
                  },
                  {
                    q: 'بهترین ابزارهای تولید تصویر، ویدیو و صدا با هوش مصنوعی',
                    a: 'در تولید تصویر، Midjourney برای کارگردانی هنری و نورپردازی سینمایی و Ideogram برای نوشتن متن خوانا، لوگو و پوستر پیشتازند. در ویدیو، Runway، Kling AI، Luma Dream Machine و HeyGen (برای آواتار سخنگو و دوبله) و در صدا و موسیقی، ElevenLabs و Suno استاندارد صنعتی محسوب می‌شوند.',
                  },
                  {
                    q: 'تفاوت اشتراک ماهانه با ابزارهای BYOK متصل به API ویگاس چیست؟',
                    a: 'در ابزارهای اشتراکی، معمولاً برای هر سرویس ۲۰ دلار در ماه می‌پردازید حتی اگر مصرف کمی داشته باشید. اما ابزارهای BYOK مانند Cline، Aider، n8n، Dify و Open WebUI اجازه می‌دهند یک کلید API ویگاس وارد کنید و فقط به اندازه توکن واقعی مصرفی از کیف‌پول اعتباری خود (همراه با ۵ دلار اعتبار هدیه اولیه) پرداخت نمایید.',
                  },
                ]
              : [
                  {
                    q: 'Best AI coding editors, CLI agents & BYOK workflows',
                    a: 'For full AI-first IDE experiences, Cursor and Windsurf lead multi-file refactoring and inline completions. For terminal-first or open-source BYOK control, Claude Code, Cline, Aider, OpenCode, and Kilo Code let engineers inspect every diff and route directly through vigas.app/api/v1 with zero token markup.',
                  },
                  {
                    q: 'AI workflow automation, RAG & self-hosted team workspaces',
                    a: 'Engineering and ops teams standardize on n8n and Dify to orchestrate multi-step AI agents, webhooks, and document RAG pipelines. For privacy-first internal chat across Claude, Gemini, and DeepSeek, Open WebUI pairs cleanly with a single Vigas prepaid API balance.',
                  },
                  {
                    q: 'Research answer engines, long-document synthesis & open weights',
                    a: 'Perplexity excels at live web answers with checkable citations, NotebookLM turns dense PDFs into grounded summaries and audio briefs, Claude handles nuanced long-context writing and Artifacts, DeepSeek leads open-weight cost efficiency, and Hugging Face anchors the open model ecosystem.',
                  },
                  {
                    q: 'Best AI image, video, voice & music generation studios',
                    a: 'Midjourney remains the benchmark for editorial lighting while Ideogram dominates legible typography and logos. For video, Runway, Luma Dream Machine, Kling AI, and HeyGen cover cinematic shots and multilingual avatars; ElevenLabs and Suno lead speech synthesis and music.',
                  },
                  {
                    q: 'Why BYOK tools on the Vigas API save teams up to 70%',
                    a: 'Stacking separate $20/month seat subscriptions locks you into one vendor. Open-source BYOK apps (Cline, Aider, OpenCode, Dify, n8n, Open WebUI) connect to one OpenAI-compatible Vigas key so you pay raw pass-through per-token rates across 25+ frontier models.',
                  },
                ]
            ).map((item, idx) => (
              <details
                key={item.q}
                open={idx === 0}
                className="card"
                style={{ borderRadius: 16, padding: '2px 18px', border: '1px solid var(--vg-line)' }}
              >
                <summary
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '14px 0',
                    cursor: 'pointer',
                    fontSize: 15.5,
                    fontWeight: 600,
                    color: 'var(--vg-ink)',
                  }}
                >
                  <h3 style={{ margin: 0, font: 'inherit' }}>{item.q}</h3>
                  <Icon name="chevDown" size={16} style={{ color: 'var(--vg-orange-text)', flexShrink: 0 }} />
                </summary>
                <p style={{ margin: '0 0 16px', fontSize: 14.5, lineHeight: isFa ? 1.9 : 1.7, color: 'var(--vg-ink2)' }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="tools-faq" style={{ display: 'flex', flexWrap: 'wrap', gap: 32, padding: '40px 0 56px', borderTop: '1px solid var(--vg-line)' }}>
          <div style={{ flex: '1 1 300px', minWidth: 0 }}>
            <h2
              id="tools-faq"
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(26px,2.8vw,36px)' : 'clamp(28px,3vw,40px)',
                lineHeight: isFa ? 1.2 : 1.04,
                margin: '8px 0 10px',
                letterSpacing: isFa ? 0 : '-.02em',
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {isFa ? (
                <>
                  پرسش‌های <em className="hi">دایرکتوری ابزارها.</em>
                </>
              ) : (
                <>
                  Curated <em className="hi">AI apps FAQ.</em>
                </>
              )}
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--vg-ink2)', maxWidth: 380, lineHeight: isFa ? 1.75 : undefined }}>
              {isFa
                ? 'تمامی ابزارها به‌صورت دستی توسط تحریریه ویگاس بررسی شده و با قیمت‌گذاری شفاف و آرای واقعی جامعه رتبه‌بندی می‌شوند.'
                : 'Every application is manually reviewed by Vigas editors, tagged with verified pricing, and sorted by real community upvotes.'}
            </p>
          </div>
          <div style={{ flex: '2 1 560px', minWidth: 0 }}>
            {faqItems.map((f) => (
              <details key={f.q} style={{ borderTop: '1px solid var(--vg-line-faq)', padding: '4px 0' }}>
                <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '16px 0', fontSize: 17, fontWeight: 500 }}>
                  <h3 style={{ margin: 0, font: 'inherit' }}>{f.q}</h3>
                  <Icon name="plus" size={20} className="pm" style={{ color: 'var(--vg-orange-text)' }} />
                </summary>
                <p style={{ margin: '0 0 18px', color: 'var(--vg-ink2)', maxWidth: 680, lineHeight: isFa ? 1.8 : undefined }}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          id="submit"
          aria-labelledby="submit-title"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24,
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'clamp(22px,3vw,40px)',
            borderRadius: 28,
            background: 'linear-gradient(100deg,#C93905,#E8490F)',
            color: '#fff',
            scrollMarginTop: 24,
          }}
        >
          <div style={{ flex: '1 1 420px' }}>
            <h2
              id="submit-title"
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(26px,3vw,38px)' : 'clamp(32px,3.4vw,46px)',
                margin: 0,
                lineHeight: isFa ? 1.22 : 1.04,
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {isFa ? 'ابزار هوش مصنوعی جدیدی ساخته‌اید؟' : 'Built something people should know about?'}
            </h2>
            <p style={{ margin: '10px 0 0', fontSize: 16, maxWidth: 560 }}>
              {isFa
                ? 'محصول خود را ثبت کنید. تحریریه ما همه ابزارها را آزمایش می‌کند و برترین‌ها در خبرنامه هفتگی معرفی می‌شوند.'
                : 'Submit your tool. Our editors test every submission, and the best ones make the weekly newsletter.'}
            </p>
          </div>
          <a href="mailto:tools@vigas.app?subject=Tool%20submission" className="btn dark-btn" style={{ minHeight: 52, padding: '0 26px', fontSize: 15 }}>
            {isFa ? 'ارسال ابزار' : 'Submit a tool'}
          </a>
        </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </LangShell>
  );
}

export async function ToolDetailPageView({ slug, lang = 'en' }: { slug: string; lang?: 'en' | 'fa' }) {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools', `tool:${slug}`);

  const isFa = lang === 'fa';
  const [tool, all] = await Promise.all([getToolBySlug(slug), getTools({ sort: 'votes' })]);
  if (!tool) notFound();
  const localized = localizeTool(tool, lang);
  const categorySlug = tool.category.toLowerCase();
  const catDisplay = isFa ? (TOOL_CATEGORY_LABELS_FA[tool.category] ?? tool.category) : tool.category;
  const pricingDisplay = isFa ? (PRICING_FA[tool.pricing] ?? tool.pricing) : tool.pricing;
  const rank = all.findIndex((t) => t.slug === tool.slug) + 1;
  const categoryTools = all.filter((t) => t.category === tool.category);
  const categoryRank = categoryTools.findIndex((t) => t.slug === tool.slug) + 1;
  const similar = [...categoryTools.filter((t) => t.slug !== tool.slug), ...all.filter((t) => t.category !== tool.category)].slice(0, 3);
  const compared = [tool, ...similar];
  const faqItems = getToolDetailFaq(tool, all, rank, categoryRank, lang);
  const previewUrl = toolImageUrl(tool.slug, tool.imageUrl);
  const homeHref = isFa ? '/fa' : '/';
  const homeLabel = isFa ? 'ویگاس' : 'Home';
  const toolsLabel = isFa ? 'ابزارهای هوش مصنوعی' : 'AI Tools';

  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: tool.name,
      inLanguage: lang,
      description: localized.description,
      applicationCategory: APP_CATEGORY[tool.category] ?? 'WebApplication',
      operatingSystem: 'Web',
      url: tool.url,
      image: previewUrl ? [absoluteUrl(previewUrl), absoluteUrl(`/og/tool/${tool.slug}`)] : [absoluteUrl(`/og/tool/${tool.slug}`)],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        description: pricingDisplay,
        url: tool.url,
      },
      // The ratings are editorial seed values, so the Persian pages do not mark them up.
      ...(isFa
        ? {}
        : { aggregateRating: { '@type': 'AggregateRating', ratingValue: tool.rating.toFixed(1), bestRating: '5', worstRating: '1', ratingCount: tool.votes } }),
    },
    breadcrumbLd([
      { name: homeLabel, path: homeHref },
      { name: toolsLabel, path: toolsHref(lang) },
      { name: catDisplay, path: toolsHref(lang, `/category/${categorySlug}`) },
      { name: tool.name, path: toolsHref(lang, `/${tool.slug}`) },
    ]),
    faqLd(faqItems),
  ];

  const num = (n: number) => (isFa ? faDigits(n) : String(n));
  const facts: Array<{ label: string; value: string; note?: string }> = [
    {
      label: isFa ? `رتبه در ${catDisplay}` : `Rank in ${tool.category}`,
      value: isFa ? `${num(categoryRank)} از ${num(categoryTools.length)}` : `#${categoryRank} of ${categoryTools.length}`,
      note: isFa ? `رتبه ${num(rank)} از ${num(all.length)} در کل` : `#${rank} of ${all.length} overall`,
    },
    { label: isFa ? 'امتیاز' : 'Rating', value: isFa ? `${faDigits(tool.rating.toFixed(1))} از ۵` : `${tool.rating.toFixed(1)} of 5` },
    { label: isFa ? 'رأی سازندگان' : 'Builder upvotes', value: tool.votes.toLocaleString(isFa ? 'fa-IR' : 'en-US') },
    { label: isFa ? 'مدل قیمت' : 'Pricing', value: pricingDisplay },
  ];
  const connect: Array<[label: string, value: string]> = [
    ['Base URL', 'https://vigas.app/api/v1'],
    ['API Key', 'sk-vg-v1-••••••••'],
    ['Model', 'google/gemini-4-hydrogen'],
  ];

  return (
    <LangShell lang={lang}>
      <JsonLd data={ld} />
      <SiteHeader active="tools" lang={lang} />
      <main id="main">
        <section className="vp-hero vp-hero-tool">
          <div className="vp-wrap vp-tool-top">
            <div style={{ minWidth: 0 }}>
              <Breadcrumb
                lang={lang}
                items={[
                  { name: homeLabel, href: homeHref },
                  { name: toolsLabel, href: toolsHref(lang) },
                  { name: catDisplay, href: toolsHref(lang, `/category/${categorySlug}`) },
                  { name: tool.name },
                ]}
              />
              <div className="vp-tool-name">
                <ToolMark slug={tool.slug} iconUrl={tool.iconUrl} color={tool.color} letter={tool.letter} size={104} radius={28} fontSize={46} />
                <div style={{ minWidth: 0 }}>
                  {isFa && toolNameFa(tool.slug) ? (
                    <h1>
                      <bdi dir="ltr">{tool.name}</bdi> <span className="vp-name-fa">{toolNameFa(tool.slug)}</span>
                    </h1>
                  ) : (
                    <h1 dir="ltr">{tool.name}</h1>
                  )}
                  <ToolBadges tool={tool} lang={lang} />
                </div>
              </div>
              <p className="vp-tool-tagline">{localized.tagline}</p>
              <p className="vp-lead" style={{ fontSize: 16.5, lineHeight: 1.85 }}>
                {localized.description}
              </p>
              <div className="vp-tool-actions">
                <a href={tool.url} className="vp-btn vp-btn-go" target="_blank" rel="noopener noreferrer">
                  {isFa ? (
                    <>
                      مشاهده <bdi dir="ltr">{host(tool.url)}</bdi>
                    </>
                  ) : (
                    <>Visit {host(tool.url)}</>
                  )}
                  <Icon name="external" size={17} />
                  <span className="sr-only">{isFa ? '(در تب جدید باز می‌شود)' : '(opens in a new tab)'}</span>
                </a>
                <ToolVote slug={tool.slug} name={tool.name} votes={tool.votes} lang={lang} />
              </div>
            </div>
            {previewUrl && (
              <figure className="vp-browser">
                <div dir="ltr" className="bar">
                  <i style={{ background: '#ff5f57' }} />
                  <i style={{ background: '#febc2e' }} />
                  <i style={{ background: '#28c840' }} />
                  <span className="mn">{host(tool.url)}</span>
                </div>
                <img
                  src={previewUrl}
                  alt={isFa ? `پیش‌نمایش رابط کاربری ${tool.name} در دسته ${catDisplay}` : `${tool.name} — ${tool.category} application interface preview`}
                  width={640}
                  height={360}
                />
              </figure>
            )}
          </div>
        </section>

        <div className="vp-band">
          <dl className="vp-wrap vp-facts">
            {facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
                {f.note && <dd className="note">{f.note}</dd>}
              </div>
            ))}
          </dl>
        </div>

        {localized.highlights.length > 0 && (
          <section className="vp-sec vp-wrap" aria-labelledby="highlights">
            <h2 id="highlights" className="sr-only">
              {isFa ? `ویژگی‌های ${tool.name}` : `${tool.name} highlights`}
            </h2>
            <ul className="vp-highlights">
              {localized.highlights.map((h, i) => (
                <li key={h}>
                  <span>
                    <Pillar height={150} tone={rankTone(i)} fade pitch={13} />
                  </span>
                  <h3>{h}</h3>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="vp-sec vp-wrap" aria-labelledby="why">
          <h2 id="why" className="vp-h3">
            {isFa ? `چرا سازندگان ${tool.name} را انتخاب می‌کنند` : `Why builders pick ${tool.name}`}
          </h2>
          <div className="vp-why">
            {(isFa
              ? [
                  ['کارکرد اصلی', localized.tagline],
                  [
                    'مناسب برای چه کسانی',
                    `تیم‌ها و توسعه‌دهندگانی که به دنبال ابزار ${catDisplay} ${tool.pricing === 'Free' ? 'کاملاً رایگان' : tool.pricing === 'Freemium' ? 'با پلن شروع رایگان' : 'حرفه‌ای و پولی'} هستند.`,
                  ],
                  ['جایگاه در ویگاس', `رتبه #${categoryRank} از ${categoryTools.length} در دسته ${catDisplay} و رتبه #${rank} از ${all.length} در کل، با رأی توسعه‌دهندگان ویگاس.`],
                ]
              : [
                  ['What it does', localized.tagline],
                  ['Who it’s for', `Builders and teams looking for a ${tool.category.toLowerCase()} tool${tool.pricing === 'Free' ? ' that costs nothing to start' : tool.pricing === 'Freemium' ? ' with a free tier to try first' : ' worth paying for'}.`],
                  ['How it ranks', `#${categoryRank} of ${categoryTools.length} in ${tool.category} and #${rank} of ${all.length} overall, by builder upvotes on Vigas.`],
                ]
            ).map(([t, d]) => (
              <div key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        {tool.runsOnVigas && (
          <section className="vp-sec vp-wrap" aria-labelledby="connect">
            <div className="vp-card vp-connect">
              <div>
                <h2 id="connect" className="vp-h3">
                  {isFa ? `اتصال ${tool.name} به ` : `Connect ${tool.name} to `}
                  <span className="vp-fire">{isFa ? 'ویگاس' : 'Vigas'}</span>
                </h2>
                <ol>
                  {(isFa
                    ? [`وارد تنظیمات ${tool.name} و بخش API Provider شوید.`, 'گزینه‌ی «OpenAI Compatible» را انتخاب کنید.', 'آدرس پایه و کلید API ویگاس خود را وارد کنید.']
                    : [`Open ${tool.name} → Settings → API Provider.`, 'Choose “OpenAI Compatible”.', 'Paste the Vigas Base URL and your API key.']
                  ).map((step, i) => (
                    <li key={step}>
                      <span className="num" dir="ltr" aria-hidden="true">
                        {toRoman(i + 1)}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="fields" dir="ltr">
                {connect.map(([label, value]) => (
                  <div key={label}>
                    <span>
                      <small>{label}</small>
                      <span className="mn">{value}</span>
                    </span>
                    {label !== 'API Key' && <CopyButton text={value} label={`${isFa ? 'کپی' : 'Copy'} ${label}`} copiedText={isFa ? 'کپی شد' : 'Copied'} />}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="vp-wrap vp-sec">
        {similar.length > 0 && (
          <>
            <section aria-labelledby="cmp" style={{ paddingBottom: 56 }}>
              <h2
                id="cmp"
                className="sf"
                style={{
                  fontSize: isFa ? 'clamp(26px,2.8vw,38px)' : 'clamp(30px,3.2vw,42px)',
                  margin: '10px 0 20px',
                  letterSpacing: isFa ? 0 : '-.02em',
                  lineHeight: isFa ? 1.2 : 1.04,
                  fontWeight: isFa ? 700 : 400,
                }}
              >
                {isFa ? (
                  <>
                    مقایسه {tool.name} با جایگزین‌های <em className="hi">{catDisplay}</em>
                  </>
                ) : (
                  <>
                    Compare {tool.name} with <em className="hi">{tool.category.toLowerCase()}</em> alternatives
                  </>
                )}
              </h2>
              <div className="card" style={{ borderRadius: 20, overflow: 'hidden' }}>
                <div className="rt-desktop tablewrap">
                  <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse' }}>
                    <caption className="sr-only">
                      {isFa ? `مقایسه ${tool.name} و ابزارهای مشابه ${catDisplay}` : `Comparison between ${tool.name} and ${tool.category} alternatives`}
                    </caption>
                    <thead>
                      <tr className="mn" style={{ background: 'var(--vg-bg2)', fontSize: 12, color: 'var(--vg-ink3)', textTransform: 'uppercase', letterSpacing: '.07em' }}>
                        <th scope="col" style={{ padding: '12px 18px', textAlign: 'start', fontWeight: 500 }}>
                          {isFa ? 'ابزار' : 'Tool'}
                        </th>
                        <th scope="col" style={{ padding: '12px 18px', textAlign: 'start', fontWeight: 500 }}>
                          {isFa ? 'مدل قیمت' : 'Pricing'}
                        </th>
                        <th scope="col" style={{ padding: '12px 18px', textAlign: 'end', fontWeight: 500 }}>
                          {isFa ? 'امتیاز سازندگان' : 'Builder rating'}
                        </th>
                        <th scope="col" style={{ padding: '12px 18px', textAlign: 'end', fontWeight: 500 }}>
                          {isFa ? 'تعداد آرا' : 'Upvotes'}
                        </th>
                        <th scope="col" style={{ padding: '12px 18px', textAlign: 'end', fontWeight: 500 }}>
                          Vigas API
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {compared.map((item) => {
                        const current = item.slug === tool.slug;
                        return (
                          <tr key={item.slug} className="hov" style={{ borderTop: '1px solid var(--vg-line-soft)', background: current ? 'var(--vg-orange-soft)' : undefined }}>
                            <th scope="row" style={{ padding: '13px 18px', textAlign: 'start', fontWeight: 500 }}>
                              {current ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                                  <ToolMark slug={item.slug} iconUrl={item.iconUrl} color={item.color} letter={item.letter} size={28} radius={8} fontSize={14} />
                                  <span>
                                    <bdi dir="ltr">{item.name}</bdi>{' '}
                                    <span className="pill" style={{ marginInlineStart: 6 }}>
                                      {isFa ? 'فعلی' : 'Current'}
                                    </span>
                                  </span>
                                </span>
                              ) : (
                                <Link href={toolsHref(lang, `/${item.slug}`)} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: 'var(--vg-ink)' }}>
                                  <ToolMark slug={item.slug} iconUrl={item.iconUrl} color={item.color} letter={item.letter} size={28} radius={8} fontSize={14} />
                                  <bdi dir="ltr">{item.name}</bdi>
                                </Link>
                              )}
                            </th>
                            <td className="mn" style={{ padding: '13px 18px', fontSize: 13, color: item.pricing === 'Free' ? 'var(--vg-green)' : 'var(--vg-ink2)' }}>
                              {isFa ? (PRICING_FA[item.pricing] ?? item.pricing) : item.pricing}
                            </td>
                            <td className="mn" dir="ltr" style={{ padding: '13px 18px', textAlign: 'end', fontSize: 13, color: 'var(--vg-sand)' }}>
                              ★ {item.rating.toFixed(1)}
                            </td>
                            <td className="mn" dir="ltr" style={{ padding: '13px 18px', textAlign: 'end', fontSize: 13 }}>
                              ▲ {item.votes.toLocaleString('en-US')}
                            </td>
                            <td className="mn" style={{ padding: '13px 18px', textAlign: 'end', fontSize: 12 }}>
                              {item.runsOnVigas ? <span style={{ color: 'var(--vg-orange-text)' }}>{isFa ? 'پشتیبانی‌شده' : 'Supported'}</span> : <span style={{ color: 'var(--vg-ink3)' }}>—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="rt-mobile">
                  {compared.map((item, idx) => {
                    const current = item.slug === tool.slug;
                    return (
                      <div key={item.slug} style={{ padding: '14px 16px', borderTop: idx ? '1px solid var(--vg-line-soft)' : undefined, background: current ? 'var(--vg-orange-soft)' : undefined, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <ToolMark slug={item.slug} iconUrl={item.iconUrl} color={item.color} letter={item.letter} size={30} radius={9} fontSize={15} />
                          {current ? (
                            <b style={{ fontWeight: 600 }}>
                              <bdi dir="ltr">{item.name}</bdi>{' '}
                              <span className="pill" style={{ marginInlineStart: 4 }}>
                                {isFa ? 'فعلی' : 'Current'}
                              </span>
                            </b>
                          ) : (
                            <Link href={toolsHref(lang, `/${item.slug}`)} style={{ fontWeight: 600, color: 'var(--vg-ink)' }}>
                              <bdi dir="ltr">{item.name}</bdi>
                            </Link>
                          )}
                          <span className="mn" dir="ltr" style={{ marginInlineStart: 'auto', fontSize: 12, color: 'var(--vg-sand)' }}>
                            ★ {item.rating.toFixed(1)}
                          </span>
                        </div>
                        <div className="mn" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: 12, color: 'var(--vg-ink2)' }}>
                          <span>{isFa ? (PRICING_FA[item.pricing] ?? item.pricing) : item.pricing}</span>
                          <span dir="ltr">▲ {item.votes.toLocaleString('en-US')} {isFa ? 'رأی' : 'upvotes'}</span>
                          <span>{item.runsOnVigas ? 'Vigas API' : isFa ? (TOOL_CATEGORY_LABELS_FA[item.category] ?? item.category) : item.category}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

          </>
        )}

        {similar.length > 0 && (
          <section aria-labelledby="similar" style={{ paddingBottom: 56 }}>
            <h2 id="similar" className="vp-h3">
              {isFa ? (
                <>
                  ابزارهای بیشتر در دسته <span className="vp-sand">{catDisplay}</span>
                </>
              ) : (
                <>
                  More <span className="vp-sand">{tool.category.toLowerCase()}</span> tools
                </>
              )}
            </h2>
            <div className="vp-similar">
              {similar.map((t) => (
                <Link key={t.slug} href={toolsHref(lang, `/${t.slug}`)} className="vp-card vp-hover">
                  <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={52} radius={14} fontSize={22} />
                  <span>
                    <b dir="ltr">{t.name}</b>
                    <span className="tagline">{localizeTool(t, lang).tagline}</span>
                    <span className="meta">
                      {isFa ? (TOOL_CATEGORY_LABELS_FA[t.category] ?? t.category) : t.category} · {isFa ? (PRICING_FA[t.pricing] ?? t.pricing) : t.pricing} · ★ {t.rating.toFixed(1)} · ▲{' '}
                      {t.votes.toLocaleString('en-US')}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="tool-faq" style={{ display: 'flex', flexWrap: 'wrap', gap: 40, padding: '48px 0 64px', borderTop: '1px solid var(--vg-line)' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <h2
              id="tool-faq"
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(28px,3vw,40px)' : 'clamp(32px,3.4vw,44px)',
                lineHeight: isFa ? 1.2 : 1.04,
                margin: '10px 0 14px',
                letterSpacing: isFa ? 0 : '-.02em',
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {isFa ? (
                <>
                  سوالات رایج درباره <em className="hi">{tool.name}.</em>
                </>
              ) : (
                <>
                  Questions about <em className="hi">{tool.name}.</em>
                </>
              )}
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href={toolsHref(lang, `/category/${categorySlug}`)} className="tag">
                {isFa ? `همه ابزارهای ${catDisplay}` : `All ${tool.category} tools`}
              </Link>
              <Link href={toolsHref(lang, '/collection/free')} className="tag">
                {isFa ? 'ابزارهای رایگان AI' : 'Free AI tools'}
              </Link>
            </div>
          </div>
          <div style={{ flex: '2 1 560px', minWidth: 0 }}>
            {faqItems.map((f) => (
              <details key={f.q} style={{ borderTop: '1px solid var(--vg-line-faq)', padding: '4px 0' }}>
                <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '16px 0', fontSize: 17, fontWeight: 500 }}>
                  <h3 style={{ margin: 0, font: 'inherit' }}>{f.q}</h3>
                  <Icon name="plus" size={20} className="pm" style={{ color: 'var(--vg-orange-text)' }} />
                </summary>
                <p style={{ margin: '0 0 18px', color: 'var(--vg-ink2)', maxWidth: 680, lineHeight: isFa ? 1.8 : undefined }}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24,
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'clamp(22px,3vw,40px)',
            borderRadius: 28,
            background: 'var(--vg-surface)',
            border: '1px solid var(--vg-orange-edge)',
          }}
        >
          <div style={{ flex: '1 1 420px' }}>
            <h2
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(26px,2.8vw,38px)' : 'clamp(30px,3.2vw,44px)',
                margin: 0,
                lineHeight: isFa ? 1.22 : 1.04,
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {isFa ? (
                <>
                  خودتان می‌سازید؟ <em className="hi">یک کلید، همه مدل‌ها.</em>
                </>
              ) : (
                <>
                  Building your own? <em className="hi">One key, every model.</em>
                </>
              )}
            </h2>
            <p style={{ margin: '10px 0 0', color: 'var(--vg-ink2)', maxWidth: 560, lineHeight: isFa ? 1.75 : undefined }}>
              {isFa
                ? 'ویگاس از طریق یک اندپوینت سازگار با OpenAI با اعتبار پیش‌پرداخت و قیمت مستقیم، به تمام مدل‌های پیشتاز متصل می‌شود.'
                : 'Vigas routes to every frontier model through one OpenAI-compatible endpoint, with prepaid credits and honest prices.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/models" className="btn key" style={{ minHeight: 50 }}>
              {isFa ? 'مشاهده تعرفه مدل‌ها' : 'See model prices'}
            </Link>
            <Link href={toolsHref(lang)} className="btn gh" style={{ minHeight: 50 }}>
              {isFa ? 'همه ابزارها' : 'All tools'}
            </Link>
          </div>
        </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </LangShell>
  );
}

export async function ToolCategoryPageView({ category, lang = 'en' }: { category: ToolCategory; lang?: 'en' | 'fa' }) {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools');

  const isFa = lang === 'fa';
  const tools = await getTools({ sort: 'votes' });
  const catTools = tools.filter((t) => t.category === category);
  const seo = (isFa ? TOOL_CATEGORY_SEO_FA : TOOL_CATEGORY_SEO)[category];
  const catDisplay = isFa ? (TOOL_CATEGORY_LABELS_FA[category] ?? category) : category;
  const lbHref = seo.relatedLeaderboard === 'overall' ? '/leaderboard' : `/leaderboard/${seo.relatedLeaderboard}`;
  const newsHref = isFa
    ? `/news/fa/category/${seo.relatedNewsCategory.toLowerCase()}`
    : `/news/category/${seo.relatedNewsCategory.toLowerCase()}`;
  const homeHref = isFa ? '/fa' : '/';
  const homeLabel = isFa ? 'خانه' : 'Home';
  const toolsLabel = isFa ? 'ابزارها' : 'Tools';

  return (
    <LangShell lang={lang}>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: homeLabel, path: homeHref },
            { name: toolsLabel, path: toolsHref(lang) },
            { name: catDisplay, path: toolsHref(lang, `/category/${seo.slug}`) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: seo.title,
            description: seo.description,
            inLanguage: lang,
            url: absoluteUrl(toolsHref(lang, `/category/${seo.slug}`)),
            mainEntity: {
              '@type': 'ItemList',
              name: isFa ? `ابزارهای هوش مصنوعی ${catDisplay}` : `${category} AI tools`,
              numberOfItems: catTools.length,
              itemListElement: catTools.map((t, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: absoluteUrl(toolsHref(lang, `/${t.slug}`)),
                name: t.name,
              })),
            },
          },
          ...(seo.faqs.length > 0 ? [faqLd(seo.faqs)] : []),
        ]}
      />
      <SiteHeader active="tools" lang={lang} />
      <main id="main">
        <div className="vp-hero vp-hero-tools">
          <header className="vp-wrap vp-page-head">
            <Breadcrumb lang={lang} items={[{ name: homeLabel, href: homeHref }, { name: toolsLabel, href: toolsHref(lang) }, { name: catDisplay }]} />
            <div className="row">
              <div>
                <h1 className="vp-h1">
                  {isFa ? (
                    <>
                      بهترین ابزارهای AI <span className="vp-sand">{catDisplay}</span>
                    </>
                  ) : (
                    <>
                      Best <span className="vp-sand">{category.toLowerCase()}</span> AI tools
                    </>
                  )}
                </h1>
                <p className="vp-lead">
                  {isFa ? `${faDigits(catTools.length)} ابزار، به‌ترتیب رأی سازندگان.` : `${catTools.length} ${catTools.length === 1 ? 'tool' : 'tools'}, ranked by builder upvotes.`}
                </p>
              </div>
              <Link href={lbHref} className="vp-btn vp-btn-ghost vp-btn-sm">
                {isFa ? 'لیدربورد مدل‌ها' : 'Leaderboard'}
                <Icon name="arrow" size={15} className="vp-flip" />
              </Link>
            </div>
          </header>
        </div>

        <div className="vp-wrap">
        <section id="dir" aria-label={isFa ? `ابزارهای ${catDisplay}` : `${category} tools`} style={{ paddingBottom: 56 }}>
          <ToolsDirectory
            key={`${lang}:${category}`}
            tools={tools}
            categories={TOOL_CATEGORIES}
            initialCategory={category}
            categoryMode="link"
            lang={lang}
          />
        </section>

        <section aria-labelledby="cat-explore" style={{ display: 'flex', flexWrap: 'wrap', gap: 36, padding: '44px 0 84px', borderTop: '1px solid var(--vg-line)' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <h2
              id="cat-explore"
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(26px,2.8vw,34px)' : 'clamp(28px,3vw,38px)',
                lineHeight: isFa ? 1.2 : 1.04,
                margin: '8px 0 12px',
                letterSpacing: isFa ? 0 : '-.02em',
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {seo.heading} <em className="hi">{seo.accent}</em>
            </h2>
            <p style={{ fontSize: 15, color: 'var(--vg-ink2)', margin: '0 0 18px', maxWidth: 460, lineHeight: isFa ? 1.8 : undefined }}>{seo.intro}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href={lbHref} className="tag">
                {isFa ? 'لیدربورد مدل‌ها' : 'Model leaderboard'}
              </Link>
              <Link href={newsHref} className="tag">
                {isFa ? `اخبار ${NEWS_CATEGORY_LABELS_FA[seo.relatedNewsCategory]}` : `${seo.relatedNewsCategory} news`}
              </Link>
              <Link href={toolsHref(lang, '/collection/free')} className="tag">
                {isFa ? 'ابزارهای رایگان AI' : 'Free AI tools'}
              </Link>
              <Link href={toolsHref(lang, '/collection/vigas-api')} className="tag">
                {isFa ? 'ابزارهای Vigas API' : 'Vigas API tools'}
              </Link>
              <Link href="/models" className="tag">
                {isFa ? 'تعرفه‌های API' : 'API prices'}
              </Link>
            </div>
          </div>
          <div style={{ flex: '2 1 560px', minWidth: 0 }}>
            {seo.faqs.map((f) => (
              <details key={f.q} style={{ borderTop: '1px solid var(--vg-line-faq)', padding: '4px 0' }}>
                <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '16px 0', fontSize: 17, fontWeight: 500 }}>
                  <h3 style={{ margin: 0, font: 'inherit' }}>{f.q}</h3>
                  <Icon name="plus" size={20} className="pm" style={{ color: 'var(--vg-orange-text)' }} />
                </summary>
                <p style={{ margin: '0 0 18px', color: 'var(--vg-ink2)', maxWidth: 680, lineHeight: isFa ? 1.8 : undefined }}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </LangShell>
  );
}

export async function ToolCollectionPageView({ slug, lang = 'en' }: { slug: ToolCollectionSlug; lang?: 'en' | 'fa' }) {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools');

  const isFa = lang === 'fa';
  const tools = await getTools({ sort: 'votes' });
  const baseCol = TOOL_COLLECTIONS[slug];
  const col = isFa ? TOOL_COLLECTIONS_FA[slug] : baseCol;
  const colTools = tools.filter(baseCol.filter);
  const availableCategories = TOOL_CATEGORIES.filter((c) => colTools.some((t) => t.category === c));
  const homeHref = isFa ? '/fa' : '/';
  const homeLabel = isFa ? 'خانه' : 'Home';
  const toolsLabel = isFa ? 'ابزارها' : 'Tools';

  return (
    <LangShell lang={lang}>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: homeLabel, path: homeHref },
            { name: toolsLabel, path: toolsHref(lang) },
            { name: col.name, path: toolsHref(lang, `/collection/${col.slug}`) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: col.title,
            description: col.description,
            inLanguage: lang,
            url: absoluteUrl(toolsHref(lang, `/collection/${col.slug}`)),
            mainEntity: {
              '@type': 'ItemList',
              name: col.name,
              numberOfItems: colTools.length,
              itemListElement: colTools.map((t, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: absoluteUrl(toolsHref(lang, `/${t.slug}`)),
                name: t.name,
              })),
            },
          },
          ...(col.faqs.length > 0 ? [faqLd(col.faqs)] : []),
        ]}
      />
      <SiteHeader active="tools" lang={lang} />
      <main id="main">
        <div className="vp-hero vp-hero-tools">
          <header className="vp-wrap vp-page-head">
            <Breadcrumb lang={lang} items={[{ name: homeLabel, href: homeHref }, { name: toolsLabel, href: toolsHref(lang) }, { name: col.name }]} />
            <div className="row">
              <div>
                <h1 className="vp-h1">{col.name}</h1>
                <p className="vp-lead">
                  {isFa ? `${faDigits(colTools.length)} ابزار` : `${colTools.length} ${colTools.length === 1 ? 'tool' : 'tools'}`}
                </p>
              </div>
              <Link href={toolsHref(lang)} className="vp-btn vp-btn-ghost vp-btn-sm">
                {isFa ? 'همه ابزارها' : 'All tools'}
                <Icon name="arrow" size={15} className="vp-flip" />
              </Link>
            </div>
          </header>
        </div>

        <div className="vp-wrap">
        <section id="dir" aria-label={col.name} style={{ paddingBottom: 56 }}>
          <ToolsDirectory
            key={`${lang}:${slug}`}
            tools={colTools}
            categories={availableCategories}
            initialSort={slug === 'new' ? 'new' : 'votes'}
            lang={lang}
          />
        </section>

        <section aria-labelledby="col-explore" style={{ display: 'flex', flexWrap: 'wrap', gap: 36, padding: '44px 0 84px', borderTop: '1px solid var(--vg-line)' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <h2
              id="col-explore"
              className="sf"
              style={{
                fontSize: isFa ? 'clamp(26px,2.8vw,34px)' : 'clamp(28px,3vw,38px)',
                lineHeight: isFa ? 1.2 : 1.04,
                margin: '8px 0 12px',
                letterSpacing: isFa ? 0 : '-.02em',
                fontWeight: isFa ? 700 : 400,
              }}
            >
              {col.heading} <em className="hi">{col.accent}</em>
            </h2>
            <p style={{ fontSize: 15, color: 'var(--vg-ink2)', margin: '0 0 18px', maxWidth: 460, lineHeight: isFa ? 1.8 : undefined }}>{col.intro}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(Object.keys(TOOL_COLLECTIONS) as ToolCollectionSlug[]).map((key) => (
                <Link key={key} href={toolsHref(lang, `/collection/${key}`)} className="tag">
                  {(isFa ? TOOL_COLLECTIONS_FA : TOOL_COLLECTIONS)[key].name}
                </Link>
              ))}
              {TOOL_CATEGORIES.map((c) => (
                <Link key={c} href={toolsHref(lang, `/category/${c.toLowerCase()}`)} className="tag">
                  {isFa ? `ابزارهای ${TOOL_CATEGORY_LABELS_FA[c]}` : `${c} tools`}
                </Link>
              ))}
            </div>
          </div>
          <div style={{ flex: '2 1 560px', minWidth: 0 }}>
            {col.faqs.map((f) => (
              <details key={f.q} style={{ borderTop: '1px solid var(--vg-line-faq)', padding: '4px 0' }}>
                <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '16px 0', fontSize: 17, fontWeight: 500 }}>
                  <h3 style={{ margin: 0, font: 'inherit' }}>{f.q}</h3>
                  <Icon name="plus" size={20} className="pm" style={{ color: 'var(--vg-orange-text)' }} />
                </summary>
                <p style={{ margin: '0 0 18px', color: 'var(--vg-ink2)', maxWidth: 680, lineHeight: isFa ? 1.8 : undefined }}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </LangShell>
  );
}
