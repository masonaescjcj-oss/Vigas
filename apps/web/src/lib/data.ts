/**
 * Cached reads of public content. Every function here is shared by all visitors, so none of them may
 * take user-specific input. User-specific data (wallet, keys, votes) is read uncached in route
 * handlers and request-time components.
 */
import { cacheLife, cacheTag } from 'next/cache';
import type {
  Article,
  HomeFeed,
  LeaderboardCategory,
  LeaderboardResponse,
  ModelListItem,
  NewsCategory,
  NewsListItem,
  ToolCategory,
  ToolItem,
} from '@vigas/core';
import {
  countArticles,
  dbErrorCode,
  getArticle,
  getLeaderboard,
  listArticleSitemap,
  listArticles,
  listModels,
  listRecentSessions,
  listToolSitemap,
  listTools,
  readWithDeadline,
  type RecentSession,
  type ToolSort,
} from '@vigas/db';
import { SEED_LEADERBOARD_UPDATED_AT } from '@vigas/core/seed';
import { loadLocalArticles } from './local-articles';
import {
  PREVIEW_MODE,
  previewArticle,
  previewLeaderboard,
  previewModels,
  previewNews,
  previewSitemap,
  previewTools,
} from './preview';

/** A failed read falls back to the built-in content; without this line the failure left no trace. */
function logReadFailure(what: string, err: unknown): void {
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  console.error(`[data] ${what} read failed: ${dbErrorCode(err)}`);
}

export async function getModels(): Promise<ModelListItem[]> {
  'use cache';
  cacheLife('content');
  cacheTag('models');
  if (PREVIEW_MODE) return previewModels();
  try {
    const rows = await readWithDeadline(listModels);
    if (rows.length === 0) return previewModels();
    return rows.map((m) => ({
      id: m.id,
      name: m.name,
      org: m.org,
      contextLength: m.contextLength,
      inputPerMillionMicros: m.inputPerMillionMicros,
      outputPerMillionMicros: m.outputPerMillionMicros,
      tags: m.tags,
      priceChange24h: m.priceChange24h,
      isFree: m.inputPerMillionMicros === 0 && m.outputPerMillionMicros === 0,
      auto: m.auto,
      ...(m.description ? { description: m.description } : {}),
    }));
  } catch (err) {
    logReadFailure('models', err);
    return previewModels();
  }
}

export async function getNews(
  opts: { category?: NewsCategory | null; lang?: 'en' | 'fa' | null; limit?: number; offset?: number } = {},
): Promise<{ items: NewsListItem[]; total: number }> {
  'use cache';
  cacheLife('content');
  cacheTag('news');
  if (PREVIEW_MODE) return previewNews(opts);
  try {
    const category = opts.category ?? null;
    const lang = opts.lang ?? null;
    const limit = opts.limit ?? 20;
    const offset = opts.offset ?? 0;
    const local = loadLocalArticles()
      .filter((a) => !category || a.category === category)
      .filter((a) => !lang || (a.lang ?? 'en') === lang)
      .map(
        (a): NewsListItem => ({
          slug: a.slug,
          title: a.title,
          dek: a.dek,
          category: a.category,
          lang: a.lang ?? 'en',
          flag: a.flag,
          ...(a.imageUrl ? { imageUrl: a.imageUrl } : {}),
          author: a.author,
          publishedAt: a.publishedAt,
          readingMinutes: a.readingMinutes,
          cover: a.cover,
        }),
      );
    const localImages = new Map(local.filter((a) => a.imageUrl).map((a) => [a.slug, a.imageUrl!]));
    if (local.length === 0) {
      const [items, total] = await readWithDeadline((db) =>
        Promise.all([listArticles(db, { category, lang, limit, offset }), countArticles(db, category, lang)]),
      );
      return { items, total };
    }
    const [dbItems, dbTotal] = await readWithDeadline((db) =>
      Promise.all([listArticles(db, { category, lang, limit: 100, offset: 0 }), countArticles(db, category, lang)]),
    );
    const dbSlugs = new Set(dbItems.map((a) => a.slug));
    const enrichedDbItems = dbItems.map((a) => (a.imageUrl ? a : localImages.has(a.slug) ? { ...a, imageUrl: localImages.get(a.slug) } : a));
    const extraLocal = local.filter((a) => !dbSlugs.has(a.slug));
    const merged = [...enrichedDbItems, ...extraLocal].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return { items: merged.slice(offset, offset + limit), total: dbTotal + extraLocal.length };
  } catch (err) {
    logReadFailure('news', err);
    return previewNews(opts);
  }
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  'use cache';
  cacheLife('content');
  cacheTag('news', `article:${slug}`);
  if (PREVIEW_MODE) return previewArticle(slug);
  try {
    const localMatch = loadLocalArticles().find((a) => a.slug === slug) ?? null;
    const fromDb = await readWithDeadline((db) => getArticle(db, slug));
    if (fromDb) {
      return fromDb.imageUrl || !localMatch?.imageUrl ? fromDb : { ...fromDb, imageUrl: localMatch.imageUrl };
    }
    return localMatch;
  } catch (err) {
    logReadFailure('article', err);
    return previewArticle(slug);
  }
}

export async function getTools(
  opts: { category?: ToolCategory | null; q?: string | null; sort?: ToolSort } = {},
): Promise<ToolItem[]> {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools');
  const fallbackAll = previewTools({});
  if (PREVIEW_MODE) return previewTools(opts);
  try {
    const dbItems = await readWithDeadline((db) => listTools(db, { limit: 200 }));
    const seen = new Set(dbItems.map((t) => t.slug));
    const merged: ToolItem[] = [
      ...dbItems.map((t) => ({ ...t, voted: false })),
      ...fallbackAll.filter((t) => !seen.has(t.slug)).map((t) => ({ ...t, voted: false })),
    ];
    const q = opts.q?.trim().toLowerCase() ?? '';
    const filtered = merged.filter((t) => {
      if (opts.category && t.category !== opts.category) return false;
      if (q && !`${t.name} ${t.tagline} ${t.description} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const sort = opts.sort ?? 'votes';
    return filtered.sort((a, b) =>
      sort === 'rating'
        ? b.rating - a.rating || b.votes - a.votes
        : sort === 'new'
          ? Number(b.isNew) - Number(a.isNew) || b.votes - a.votes
          : b.votes - a.votes,
    );
  } catch (err) {
    logReadFailure('tools', err);
    return previewTools(opts);
  }
}

export async function getToolBySlug(slug: string): Promise<ToolItem | null> {
  'use cache';
  cacheLife('catalog');
  cacheTag('tools', `tool:${slug}`);
  if (PREVIEW_MODE) return previewTools({}).find((t) => t.slug === slug) ?? null;
  try {
    const all = await readWithDeadline((db) => listTools(db, { limit: 200 }));
    const tool = all.find((t) => t.slug === slug);
    return tool ? { ...tool, voted: false } : previewTools({}).find((t) => t.slug === slug) ?? null;
  } catch (err) {
    logReadFailure('tool', err);
    return previewTools({}).find((t) => t.slug === slug) ?? null;
  }
}

export async function getLeaderboardData(category: LeaderboardCategory): Promise<LeaderboardResponse> {
  'use cache';
  cacheLife('content');
  cacheTag('leaderboard', `leaderboard:${category}`);
  if (PREVIEW_MODE) return previewLeaderboard(category);
  try {
    const res = await readWithDeadline((db) => getLeaderboard(db, category));
    const seedUpdatedMs = Date.parse(SEED_LEADERBOARD_UPDATED_AT);
    const dbUpdatedMs = Date.parse(res.updatedAt);
    if (res.entries.length > 0 && Number.isFinite(dbUpdatedMs) && dbUpdatedMs >= seedUpdatedMs) {
      return res;
    }
    return previewLeaderboard(category);
  } catch (err) {
    logReadFailure('leaderboard', err);
    return previewLeaderboard(category);
  }
}

export async function getRecentSessions(): Promise<RecentSession[]> {
  'use cache';
  // A 30-second lifetime made every leaderboard page render again twice a minute.
  cacheLife('live');
  cacheTag('sessions');
  if (PREVIEW_MODE) return [];
  try {
    return await readWithDeadline((db) => listRecentSessions(db, { limit: 6 }));
  } catch (err) {
    logReadFailure('sessions', err);
    return [];
  }
}

/**
 * Up to six prices for the home page: the biggest 24h price drops first, then the best-ranked models,
 * shown in leaderboard order.
 */
function featuredPrices(models: ModelListItem[], board: LeaderboardResponse): ModelListItem[] {
  const rank = new Map(board.entries.map((e) => [e.modelId, e.rank]));
  const drops = models.filter((m) => m.priceChange24h < 0).sort((a, b) => a.priceChange24h - b.priceChange24h).slice(0, 3);
  const picked = new Map(drops.map((m) => [m.id, m]));
  for (const e of board.entries) {
    if (picked.size >= 6) break;
    const m = models.find((x) => x.id === e.modelId);
    if (m) picked.set(m.id, m);
  }
  for (const m of models) {
    if (picked.size >= 6) break;
    picked.set(m.id, m);
  }
  return [...picked.values()].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
}

export async function getHomeFeed({ lang = 'en' }: { lang?: 'en' | 'fa' } = {}): Promise<HomeFeed> {
  'use cache';
  cacheLife('content');
  cacheTag('news', 'leaderboard', 'tools', 'models');
  const [news, board, tools, models] = await Promise.all([
    getNews({ lang, limit: 6 }),
    getLeaderboardData('overall'),
    getTools({ sort: 'votes' }),
    getModels(),
  ]);
  return {
    news: news.items,
    topAgents: board.entries.slice(0, 8),
    trendingTools: tools.slice(0, 6),
    prices: featuredPrices(models, board),
  };
}

export async function getSitemapData(): Promise<{
  articles: Array<{ slug: string; updatedAt: string }>;
  tools: Array<{ slug: string }>;
}> {
  'use cache';
  cacheLife('content');
  cacheTag('news', 'tools');
  if (PREVIEW_MODE) return previewSitemap();
  try {
    const [dbArticles, tools] = await readWithDeadline((db) => Promise.all([listArticleSitemap(db), listToolSitemap(db)]));
    const bySlug = new Map<string, string>();
    for (const a of loadLocalArticles()) bySlug.set(a.slug, a.updatedAt);
    for (const a of dbArticles) bySlug.set(a.slug, a.updatedAt.toISOString());
    const articles = [...bySlug.entries()]
      .map(([slug, updatedAt]) => ({ slug, updatedAt }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { articles, tools };
  } catch (err) {
    logReadFailure('sitemap', err);
    return previewSitemap();
  }
}
