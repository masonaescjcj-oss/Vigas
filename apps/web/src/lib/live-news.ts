import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { getDb, lastLiveNewsRun, refreshLiveNews } from '@vigas/db';

/**
 * How often the outlets' feeds are fetched. Each run that publishes refreshes every news page,
 * so this stays at a few runs a day.
 */
const EVERY_MS = 3 * 60 * 60_000;

let running = false;
let lastCheck = 0;

/**
 * Keeps live news fresh without a scheduler: after a news response is sent, fetch the outlets'
 * feeds if the last run is older than EVERY_MS, publish the new stories, and refresh the news caches.
 * Set LIVE_NEWS=off to stop it.
 */
export function scheduleLiveNewsRefresh(): void {
  if (process.env.LIVE_NEWS === 'off' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const now = Date.now();
  if (running || now - lastCheck < 60_000) return;
  lastCheck = now;
  after(() => runLiveNewsRefresh());
}

export async function runLiveNewsRefresh(opts: { force?: boolean } = {}): Promise<{ published: number; errors: string[] } | null> {
  if (running) return null;
  running = true;
  try {
    const db = getDb();
    const last = await lastLiveNewsRun(db);
    if (!opts.force && last && Date.now() - last.getTime() < EVERY_MS) return null;
    const result = await refreshLiveNews(db);
    if (result.errors.length > 0) console.warn('[live-news]', result.errors.join(' | '));
    if (result.published > 0) revalidateTag('news', { expire: 0 });
    return { published: result.published, errors: result.errors };
  } catch (err) {
    console.error('[live-news] refresh failed', err);
    return null;
  } finally {
    running = false;
  }
}
