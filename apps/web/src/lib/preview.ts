/**
 * Preview mode: when DATABASE_URL is not set (e.g. a first Vercel deploy without a database), public
 * pages are served from the built-in catalog data + real Markdown files in `content/articles/`, while
 * accounts, chat and payments stay turned off. Set DATABASE_URL to turn the real backend on.
 */
import type {
  Article,
  LeaderboardCategory,
  LeaderboardResponse,
  ModelListItem,
  NewsCategory,
  NewsListItem,
  ToolCategory,
  ToolItem,
} from '@vigas/core';
import {
  SEED_CATEGORY_SESSIONS,
  SEED_LEADERBOARD_UPDATED_AT,
  SEED_TOTAL_SESSIONS,
  seedArticles,
  seedLeaderboard,
  seedModels,
  seedTools,
} from '@vigas/core/seed';
import { loadLocalArticles } from './local-articles';

export const PREVIEW_MODE = !process.env.DATABASE_URL;

export const PREVIEW_MESSAGE = 'This is a preview without a database, so accounts, billing and saved votes are turned off.';

/** Prototype stories stay suppressed unless explicitly enabled via VIGAS_DEMO_NEWS=1. */
export const DEMO_NEWS_ENABLED = process.env.VIGAS_DEMO_NEWS === '1' || process.env.VIGAS_DEMO_NEWS === 'true';

function resolvedPreviewArticles(): Article[] {
  const local = loadLocalArticles();
  const demo = DEMO_NEWS_ENABLED ? seedArticles() : [];
  const seen = new Set(local.map((a) => a.slug));
  return [...local, ...demo.filter((a) => !seen.has(a.slug))].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function previewModels(): ModelListItem[] {
  return seedModels
    .map((m) => ({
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
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function previewNews(
  opts: { category?: NewsCategory | null; lang?: 'en' | 'fa' | null; limit?: number; offset?: number },
): { items: NewsListItem[]; total: number } {
  const all = resolvedPreviewArticles()
    .filter((a) => !opts.category || a.category === opts.category)
    .filter((a) => !opts.lang || (a.lang ?? 'en') === opts.lang);
  const offset = opts.offset ?? 0;
  const items = all.slice(offset, offset + (opts.limit ?? 20)).map(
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
  return { items, total: all.length };
}

export function previewArticle(slug: string): Article | null {
  return resolvedPreviewArticles().find((a) => a.slug === slug) ?? null;
}

export function previewTools(opts: { category?: ToolCategory | null; q?: string | null; sort?: 'votes' | 'rating' | 'new' }): ToolItem[] {
  const q = opts.q?.trim().toLowerCase();
  const list = seedTools
    .filter((t) => !opts.category || t.category === opts.category)
    .filter((t) => !q || `${t.name} ${t.tagline} ${t.category}`.toLowerCase().includes(q))
    .map((t) => ({ ...t, voted: false }));
  if (opts.sort === 'rating') return list.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  if (opts.sort === 'new') return list.sort((a, b) => Number(b.isNew) - Number(a.isNew));
  return list.sort((a, b) => b.votes - a.votes);
}

export function previewLeaderboard(category: LeaderboardCategory): LeaderboardResponse {
  return {
    category,
    updatedAt: SEED_LEADERBOARD_UPDATED_AT,
    totalSessions: SEED_CATEGORY_SESSIONS[category] ?? SEED_TOTAL_SESSIONS,
    entries: seedLeaderboard(category),
  };
}

export function previewSitemap(): { articles: Array<{ slug: string; updatedAt: string }>; tools: Array<{ slug: string }> } {
  return {
    articles: resolvedPreviewArticles().map((a) => ({ slug: a.slug, updatedAt: a.updatedAt })),
    tools: seedTools.map((t) => ({ slug: t.slug })),
  };
}
