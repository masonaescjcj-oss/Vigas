import { createHash } from 'node:crypto';
import { and, desc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import type { NewsCategory } from '@vigas/core';
import type { Db } from './client';
import { addNewsSource, listNewsSources, parseFeed, storeFeedItems } from './news-ingest';
import { articles, authors, newsItems, newsSources } from './schema';

/**
 * Live news: AI stories from established outlets, published on Vigas as short briefs with the
 * outlet's own image and a link to the full story. Nothing is invented: the title, summary and image
 * are the ones the outlet publishes in its feed, and every brief credits and links its source.
 */

/** Outlets watched by default. Admins can add more (news_sources) or disable these. */
export const DEFAULT_NEWS_FEEDS: ReadonlyArray<{ name: string; url: string }> = [
  { name: 'TechCrunch', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { name: 'VentureBeat', url: 'https://venturebeat.com/category/ai/feed/' },
  { name: 'Ars Technica', url: 'https://arstechnica.com/ai/feed/' },
  { name: 'MIT Technology Review', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed' },
  { name: 'Google AI Blog', url: 'https://blog.google/technology/ai/rss/' },
  { name: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml' },
];

export const LIVE_NEWS_AUTHOR = { slug: 'vigas-wire', name: 'Vigas Wire', role: 'AI news from trusted outlets', color: '#5B8FD6' };

const COLORS = ['#FF6A1A', '#E3B65C', '#9A9DFA', '#5DB7B0', '#6FCF73', '#5B8FD6'];

/** Best-effort category from the headline and summary. */
export function guessCategory(text: string): NewsCategory {
  const t = text.toLowerCase();
  if (/\b(raises?|raised|funding|valuation|ipo|acquires?|acquisition|invest(s|ment|or)?|series [a-f]|round)\b/.test(t)) return 'Funding';
  if (/\b(regulat\w*|law(suit)?s?|court|judge|policy|senate|congress|eu ai act|copyright|ban(s|ned)?|government|antitrust|ftc)\b/.test(t)) return 'Policy';
  if (/\b(chips?|gpus?|nvidia|tpus?|hbm|data ?cent(er|re)s?|semiconductor|silicon|amd|tsmc)\b/.test(t)) return 'Hardware';
  if (/\bagent(s|ic)?\b/.test(t)) return 'Agents';
  if (/\b(model|llm|gpt|claude|gemini|llama|mistral|deepseek|qwen|grok|reasoning|benchmark)\b/.test(t)) return 'Models';
  if (/\b(app|tool|feature|plugin|extension|browser|assistant|copilot|launch(es|ed)?)\b/.test(t)) return 'Tools';
  return 'Analysis';
}

const slugify = (title: string, guid: string) => {
  const base = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/g, '');
  const hash = createHash('sha1').update(guid).digest('hex').slice(0, 6);
  return `${base || 'ai-news'}-${hash}`;
};

/** The summary cut to whole sentences, at most `max` characters. */
function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').replace(/\s*(The post .*? appeared first on .*)$/i, '').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > max * 0.4 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`;
}

export interface LiveNewsResult {
  fetched: number;
  published: number;
  errors: string[];
}

/**
 * One run: make sure the default outlets are registered, fetch every enabled feed, store the new
 * items, and publish the recent ones (newest first, at most `maxPublish`) as briefs.
 */
export async function refreshLiveNews(
  db: Db,
  opts: { fetch?: typeof fetch; maxPublish?: number; maxAgeHours?: number; now?: Date } = {},
): Promise<LiveNewsResult> {
  const doFetch = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const result: LiveNewsResult = { fetched: 0, published: 0, errors: [] };

  const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(newsSources);
  if (Number(n) === 0) {
    for (const f of DEFAULT_NEWS_FEEDS) await addNewsSource(db, f.name, f.url);
  }

  const sources = await listNewsSources(db);
  await Promise.all(
    sources.map(async (s) => {
      try {
        const res = await doFetch(s.feedUrl, {
          signal: AbortSignal.timeout(12_000),
          headers: { 'User-Agent': 'VigasNewsBot/1.0 (+https://vigas.app/news)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const items = parseFeed(await res.text());
        result.fetched += await storeFeedItems(db, s.id, items);
      } catch (err) {
        result.errors.push(`${s.name}: ${err instanceof Error ? err.message : String(err)}`);
        await db.update(newsSources).set({ lastFetchedAt: now }).where(eq(newsSources.id, s.id));
      }
    }),
  );

  await db
    .insert(authors)
    .values(LIVE_NEWS_AUTHOR)
    .onConflictDoUpdate({ target: authors.slug, set: { name: LIVE_NEWS_AUTHOR.name, role: LIVE_NEWS_AUTHOR.role, color: LIVE_NEWS_AUTHOR.color } });

  const since = new Date(now.getTime() - (opts.maxAgeHours ?? 96) * 3_600_000);
  const fresh = await db
    .select({ item: newsItems, sourceName: newsSources.name })
    .from(newsItems)
    .innerJoin(newsSources, eq(newsSources.id, newsItems.sourceId))
    .where(
      and(
        eq(newsItems.status, 'new'),
        or(gte(newsItems.publishedAt, since), and(isNull(newsItems.publishedAt), gte(newsItems.createdAt, since))),
      ),
    )
    .orderBy(desc(newsItems.publishedAt))
    .limit(opts.maxPublish ?? 12);

  for (const { item, sourceName } of fresh) {
    const slug = slugify(item.title, `${item.sourceId}:${item.guid}`);
    const summary = clip(item.summary, 900);
    const dek = clip(item.summary || item.title, 240) || item.title;
    const category = guessCategory(`${item.title} ${item.summary}`);
    const publishedAt = item.publishedAt && item.publishedAt <= now ? item.publishedAt : now;
    const body = [summary || item.title, `[Read the full story on ${sourceName}](${item.url})`].join('\n\n');
    try {
      await db
        .insert(articles)
        .values({
          slug,
          title: item.title.slice(0, 200),
          dek: dek.slice(0, 400),
          category,
          lang: 'en',
          flag: null,
          authorSlug: LIVE_NEWS_AUTHOR.slug,
          status: 'published',
          publishedAt,
          updatedAt: now,
          body,
          readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / 220)),
          cover: { big: category === 'Funding' ? '$' : 'AI', caption: sourceName.toUpperCase().slice(0, 24), color: COLORS[item.id % COLORS.length]! },
          imageUrl: item.imageUrl,
          sourceName,
          sourceUrl: item.url,
        })
        .onConflictDoNothing({ target: articles.slug });
      await db.update(newsItems).set({ status: 'drafted', articleSlug: slug, error: null }).where(eq(newsItems.id, item.id));
      result.published += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.update(newsItems).set({ status: 'error', error: message.slice(0, 500) }).where(eq(newsItems.id, item.id));
      result.errors.push(`${sourceName}: ${message}`);
    }
  }

  // Items too old to publish are set aside so they are not considered again.
  const stale = await db
    .select({ id: newsItems.id })
    .from(newsItems)
    .where(and(eq(newsItems.status, 'new'), sql`coalesce(${newsItems.publishedAt}, ${newsItems.createdAt}) < ${since.toISOString()}::timestamptz`))
    .limit(500);
  if (stale.length > 0) await db.update(newsItems).set({ status: 'ignored' }).where(inArray(newsItems.id, stale.map((r) => r.id)));

  return result;
}

/** When the feeds were last fetched (any source), or null if never. */
export async function lastLiveNewsRun(db: Db): Promise<Date | null> {
  const [row] = await db.select({ at: sql<string | null>`max(${newsSources.lastFetchedAt})::text` }).from(newsSources);
  return row?.at ? new Date(row.at) : null;
}
