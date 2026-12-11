import type { NextRequest } from 'next/server';
import { NEWS_CATEGORIES, type NewsCategory } from '@vigas/core';
import { getNews } from '@/lib/data';
import { apiError, publicJson } from '@/lib/http';
import { scheduleLiveNewsRefresh } from '@/lib/live-news';

const toInt = (v: string | null, fallback: number) => {
  if (v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isInteger(n) ? n : Number.NaN;
};

const MAX_NEWS_LIMIT = 50;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const category = sp.get('category') || null;
  if (category && !NEWS_CATEGORIES.includes(category as NewsCategory)) {
    return apiError(400, 'invalid_request', `category must be one of: ${NEWS_CATEGORIES.join(', ')}.`);
  }
  const requested = toInt(sp.get('limit'), 20);
  const offset = toInt(sp.get('offset'), 0);
  if (!(requested >= 1)) return apiError(400, 'invalid_request', 'limit must be a positive integer.');
  // Larger pages are capped rather than refused: released app builds ask for more than the cap.
  const limit = Math.min(requested, MAX_NEWS_LIMIT);
  if (!(offset >= 0 && offset <= 100_000)) return apiError(400, 'invalid_request', 'offset must be a non-negative integer.');
  scheduleLiveNewsRefresh();
  return publicJson(await getNews({ category: category as NewsCategory | null, limit, offset }));
}
