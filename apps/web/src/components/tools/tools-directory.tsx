'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError } from '@vigas/api-client';
import type { ToolCategory, ToolItem } from '@vigas/core';
import { api, useSignedInHint } from '@/lib/client/session';
import { toolImageUrl } from '@/lib/media';
import { TOOL_CATEGORY_LABELS_FA } from '@/lib/seo-catalog';
import { localizeTool, toolNameFa } from '@/lib/tools-fa';
import { Icon, ToolMark } from '../ui';
import { CATEGORY_ICONS, faDigits, PRICING_FA, ToolBadges, toRoman } from './tool-bits';
import { VoteButton, type VoteState } from './vote-button';
import { toolsHref } from '@/lib/tool-urls';

type Sort = 'votes' | 'rating' | 'new';
const PAGE = 40;

export function ToolsDirectory({
  tools,
  categories,
  initialCategory = 'All',
  initialPricing = null,
  initialVigasOnly = false,
  initialSort = 'votes',
  categoryMode = 'filter',
  lang = 'en',
  layout = 'ranked',
  hero,
  aside,
}: {
  tools: ToolItem[];
  categories: readonly ToolCategory[];
  initialCategory?: ToolCategory | 'All';
  initialPricing?: string | null;
  initialVigasOnly?: boolean;
  initialSort?: Sort;
  categoryMode?: 'filter' | 'link';
  lang?: 'en' | 'fa';
  /** `index` groups tools by category under a hero; `ranked` is one numbered list. */
  layout?: 'index' | 'ranked';
  /** Headline of the index hero, rendered on the server. */
  hero?: ReactNode;
  /** Picture beside the index hero (the top-three podium). */
  aside?: ReactNode;
}) {
  const isFa = lang === 'fa';
  const router = useRouter();
  const signedIn = useSignedInHint();
  const [cat, setCat] = useState<ToolCategory | 'All'>(initialCategory);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>(initialSort);
  const [pricing, setPricing] = useState<string | null>(initialPricing);
  const [vigasOnly, setVigasOnly] = useState(initialVigasOnly);
  const [limit, setLimit] = useState(PAGE);
  const [votes, setVotes] = useState<Record<string, VoteState>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catLabel = (c: ToolCategory | 'All') => {
    if (!isFa) return c;
    return c === 'All' ? 'همه' : (TOOL_CATEGORY_LABELS_FA[c] ?? c);
  };

  const pricingLabel = (p: string) => (isFa ? (PRICING_FA[p] ?? PRICING_FA[p.toLowerCase()] ?? p) : p);

  // Deep links: ?category=, ?q=, ?sort=, ?pricing=, ?vigas=1
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const c = sp.get('category');
    const s = sp.get('sort');
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from the URL after hydration */
    if (c && categories.includes(c as ToolCategory)) setCat(c as ToolCategory);
    if (sp.get('q')) setQ(sp.get('q')!.slice(0, 100));
    if (s === 'rating' || s === 'new') setSort(s);
    if (sp.get('pricing')) setPricing(sp.get('pricing'));
    if (sp.get('vigas') === '1') setVigasOnly(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (['category', 'q', 'sort', 'pricing', 'vigas'].some((k) => sp.has(k))) document.getElementById('dir')?.scrollIntoView();
  }, [categories]);

  // The signed-in user's own votes are fetched live (never from the shared cache).
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    api
      .tools()
      .then(({ items }) => {
        if (live) setVotes(Object.fromEntries(items.map((t) => [t.slug, { votes: t.votes, voted: Boolean(t.voted) }])));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);

  const stateOf = (t: ToolItem): VoteState => votes[t.slug] ?? { votes: t.votes, voted: false };

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = tools.filter((t) => {
      const faText = localizeTool(t, 'fa');
      return (
        (cat === 'All' || t.category === cat) &&
        (!pricing || t.pricing.toLowerCase() === pricing.toLowerCase() || (pricing.toLowerCase() === 'free' && t.pricing === 'Freemium')) &&
        (!vigasOnly || t.runsOnVigas) &&
        (!s ||
          `${t.name} ${toolNameFa(t.slug) ?? ''} ${t.tagline} ${faText.tagline} ${faText.description} ${t.category} ${TOOL_CATEGORY_LABELS_FA[t.category] ?? ''} ${t.pricing} ${PRICING_FA[t.pricing] ?? ''}`
            .toLowerCase()
            .includes(s))
      );
    });
    const v = (t: ToolItem) => votes[t.slug]?.votes ?? t.votes;
    return list.sort((a, b) =>
      sort === 'rating' ? b.rating - a.rating || a.name.localeCompare(b.name) : sort === 'new' ? Number(b.isNew) - Number(a.isNew) || v(b) - v(a) : v(b) - v(a),
    );
  }, [tools, cat, q, sort, pricing, vigasOnly, votes]);

  const vote = async (t: ToolItem) => {
    if (!signedIn) {
      router.push(`/signin?next=${encodeURIComponent(`${toolsHref(lang)}#dir`)}`);
      return;
    }
    if (busy) return;
    const prev = stateOf(t);
    setBusy(t.slug);
    setError(null);
    setVotes((m) => ({ ...m, [t.slug]: { voted: !prev.voted, votes: prev.votes + (prev.voted ? -1 : 1) } }));
    try {
      const r = await api.voteTool(t.slug);
      setVotes((m) => ({ ...m, [t.slug]: r }));
    } catch (e) {
      setVotes((m) => ({ ...m, [t.slug]: prev }));
      if (e instanceof ApiError && e.status === 401) router.push(`/signin?next=${encodeURIComponent(`${toolsHref(lang)}#dir`)}`);
      else setError(e instanceof Error ? e.message : isFa ? 'خطا در ثبت رأی.' : 'Could not save your vote.');
    } finally {
      setBusy(null);
    }
  };

  const num = (n: number) => (isFa ? faDigits(n) : String(n));
  const filtering = cat !== 'All' || q.trim() !== '' || Boolean(pricing) || vigasOnly || sort !== 'votes';
  const reset = () => setLimit(PAGE);

  const voteButton = (t: ToolItem) => <VoteButton name={t.name} state={stateOf(t)} busy={busy === t.slug} onClick={() => vote(t)} lang={lang} />;

  const nameLink = (t: ToolItem) => (
    <Link href={toolsHref(lang, `/${t.slug}`)}>
      <bdi dir="ltr">{t.name}</bdi>
    </Link>
  );

  const shot = (t: ToolItem) => {
    const src = toolImageUrl(t.slug, t.imageUrl);
    return (
      <Link href={toolsHref(lang, `/${t.slug}`)} className="shot" tabIndex={-1} aria-hidden="true">
        {src ? (
          <img src={src} alt={isFa ? `نمای ${t.name} در دسته ${catLabel(t.category)}` : `${t.name} — ${t.category} AI app screenshot`} width={640} height={360} loading="lazy" />
        ) : (
          <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={96} radius={26} fontSize={40} />
        )}
      </Link>
    );
  };

  const feature = (t: ToolItem) => (
    <article key={t.slug} className="vp-card vp-feat vp-hover">
      {shot(t)}
      <div className="body">
        <div className="top">
          <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={60} radius={16} fontSize={26} />
          <div className="who">
            <h3>{nameLink(t)}</h3>
            <ToolBadges tool={t} lang={lang} />
          </div>
          {voteButton(t)}
        </div>
        <p>{localizeTool(t, lang).tagline}</p>
        {details(t)}
      </div>
    </article>
  );

  const row = (t: ToolItem) => (
    <li key={t.slug} className="vp-card vp-row vp-hover">
      <Link href={toolsHref(lang, `/${t.slug}`)} className="main">
        <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={52} radius={14} fontSize={22} />
        <span className="who">
          <span className="line">
            <h3>
              <bdi dir="ltr">{t.name}</bdi>
            </h3>
            <ToolBadges tool={t} lang={lang} pricing={false} />
          </span>
          <span className="tagline">{localizeTool(t, lang).tagline}</span>
        </span>
      </Link>
      {voteButton(t)}
      {details(t)}
    </li>
  );

  const details = (t: ToolItem) => {
    const text = localizeTool(t, lang);
    return (
      <details className="vp-details">
        <summary>
          {isFa ? 'توضیحات بیشتر و ویژگی‌ها' : 'More details & highlights'}
          <Icon name="chevDown" size={14} />
        </summary>
        <p>{text.description}</p>
        {text.highlights.length > 0 && (
          <ul>
            {text.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        <Link href={toolsHref(lang, `/${t.slug}`)} className="vp-link">
          {isFa ? `مشاهده بررسی کامل ${t.name}` : `Read full ${t.name} review`}
        </Link>
      </details>
    );
  };

  const chips = (
    <div role="group" aria-label={isFa ? 'فیلترهای دسته‌بندی و ابزارها' : 'Category and app filters'} className="vp-chips">
      {(['All', ...categories] as const).map((c) => {
        const content = (
          <>
            {c !== 'All' && <Icon name={CATEGORY_ICONS[c]} size={17} />}
            {catLabel(c)}
          </>
        );
        return categoryMode === 'link' ? (
          <Link key={c} href={c === 'All' ? `${toolsHref(lang)}#dir` : toolsHref(lang, `/category/${c.toLowerCase()}`)} className="vp-chip" aria-current={cat === c ? 'page' : undefined}>
            {content}
          </Link>
        ) : (
          <button
            key={c}
            type="button"
            className="vp-chip"
            aria-pressed={cat === c}
            onClick={() => {
              setCat(c);
              reset();
            }}
          >
            {content}
          </button>
        );
      })}
      <button
        type="button"
        className="vp-chip"
        aria-pressed={pricing?.toLowerCase() === 'free'}
        onClick={() => {
          setPricing((p) => (p ? null : 'free'));
          reset();
        }}
      >
        {isFa ? 'رایگان / فریمیوم' : 'Free / Freemium'}
      </button>
      <button
        type="button"
        className="vp-chip"
        aria-pressed={vigasOnly}
        onClick={() => {
          setVigasOnly((v) => !v);
          reset();
        }}
      >
        {isFa ? 'API ویگاس' : 'Vigas API'}
      </button>
      {pricing && pricing.toLowerCase() !== 'free' && (
        <button type="button" className="vp-chip" aria-pressed onClick={() => setPricing(null)}>
          {isFa ? `ابزارهای ${pricingLabel(pricing)}` : `${pricing} tools`}
          <Icon name="x" size={13} />
          <span className="sr-only">{isFa ? 'حذف فیلتر' : 'Clear filter'}</span>
        </button>
      )}
    </div>
  );

  const sortSelect = (
    <label className="vp-sort">
      <span>{isFa ? 'مرتب‌سازی' : 'Sort'}</span>
      <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
        <option value="votes">{isFa ? 'پررأی‌ترین' : 'Most upvoted'}</option>
        <option value="rating">{isFa ? 'بالاترین امتیاز' : 'Top rated'}</option>
        <option value="new">{isFa ? 'جدیدترین' : 'Newest'}</option>
      </select>
    </label>
  );

  const search = (
    <form
      role="search"
      className="vp-search"
      onSubmit={(e) => {
        e.preventDefault();
        document.getElementById('dir')?.scrollIntoView({ behavior: 'smooth' });
      }}
    >
      <Icon name="search" size={20} />
      <label className="sr-only" htmlFor="tool-search">
        {isFa ? 'جستجوی ابزارها' : 'Search tools'}
      </label>
      <input
        id="tool-search"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          reset();
        }}
        placeholder={isFa ? `جستجو بین ${num(tools.length)} ابزار، مثلاً «ویدیو»` : `Search ${tools.length} tools, e.g. “video”`}
      />
    </form>
  );

  const status = (
    <>
      {error && (
        <p className="notice err" role="alert">
          {error}
        </p>
      )}
      <p className="sr-only" role="status">
        {isFa ? `${num(rows.length)} ابزار نمایش داده شد` : `${rows.length} tools shown`}
      </p>
    </>
  );

  const empty = (
    <p className="vp-empty">{isFa ? 'ابزاری با این مشخصات پیدا نشد. عبارت یا دسته دیگری را امتحان کنید.' : 'No tools match. Try another search or category.'}</p>
  );

  const more = rows.length > limit && (
    <div style={{ textAlign: 'center', marginTop: 28 }}>
      <button type="button" className="vp-btn vp-btn-ghost vp-btn-sm" onClick={() => setLimit((l) => l + PAGE)}>
        {isFa ? `نمایش ${num(Math.min(PAGE, rows.length - limit))} مورد بیشتر` : `Show ${Math.min(PAGE, rows.length - limit)} more`}
      </button>
    </div>
  );

  if (layout === 'index') {
    return (
      <>
        <section className="vp-hero vp-hero-tools">
          <div className="vp-wrap vp-hero-grid">
            <div className="vp-hero-copy">
              {hero}
              {search}
              {q.trim() !== '' && (
                <p className="vp-found">
                  <a href="#dir">{isFa ? `${num(rows.length)} نتیجه — دیدن` : `${rows.length} results — see them`}</a>
                </p>
              )}
            </div>
            {aside}
          </div>
        </section>
        <div id="dir" className="vp-band vp-filterbar">
          <div className="vp-wrap">
            {chips}
            {sortSelect}
          </div>
        </div>
        <div className="vp-wrap">
          {status}
          {rows.length === 0 ? (
            empty
          ) : filtering ? (
            <div className="vp-sec">
              <div className="vp-results">{rows.slice(0, limit).map(feature)}</div>
              {more}
            </div>
          ) : (
            categories.map((c) => {
              const list = rows.filter((t) => t.category === c);
              const [first, ...rest] = list;
              if (!first) return null;
              return (
                <section key={c} className="vp-sec" aria-labelledby={`cat-${c}`}>
                  <div className="vp-cat-head">
                    <span className="ico">
                      <Icon name={CATEGORY_ICONS[c]} size={24} />
                    </span>
                    <h2 id={`cat-${c}`} className="vp-h3">
                      {catLabel(c)}
                    </h2>
                    <span className="count">{isFa ? `${num(list.length)} ابزار` : `${list.length} ${list.length === 1 ? 'tool' : 'tools'}`}</span>
                    <span className="rule" />
                    <Link href={toolsHref(lang, `/category/${c.toLowerCase()}`)} className="vp-link">
                      {isFa ? 'دیدن دسته' : 'See category'}
                    </Link>
                  </div>
                  <div className={`vp-cat-grid${rest.length === 1 ? ' pair' : ''}`}>
                    {feature(first)}
                    {rest.length === 1 ? feature(rest[0]!) : <ul className={`vp-cat-rows${rest.length > 2 ? ' two' : ''}`}>{rest.map(row)}</ul>}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="vp-toolbar">
        {chips}
        <div className="tools">
          {search}
          {sortSelect}
        </div>
      </div>
      {status}
      {rows.length === 0 ? (
        empty
      ) : (
        <ol className="vp-ranked">
          {rows.slice(0, limit).map((t, i) => (
            <li key={t.slug} className="vp-card vp-rank vp-hover" data-place={i < 1 ? 'first' : i < 3 ? 'podium' : undefined}>
              <span className="num" dir="ltr" aria-hidden="true">
                {toRoman(i + 1)}
              </span>
              <div className="body">
                <div className="top">
                  <ToolMark slug={t.slug} iconUrl={t.iconUrl} color={t.color} letter={t.letter} size={56} radius={15} fontSize={24} />
                  <div className="who">
                    <h2>{nameLink(t)}</h2>
                    <ToolBadges tool={t} lang={lang} />
                  </div>
                  {voteButton(t)}
                </div>
                <p>{localizeTool(t, lang).tagline}</p>
                {details(t)}
              </div>
              {shot(t)}
            </li>
          ))}
        </ol>
      )}
      {more}
    </>
  );
}
