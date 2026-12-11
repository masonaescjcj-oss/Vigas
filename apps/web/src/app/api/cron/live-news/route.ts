import { timingSafeEqual } from 'node:crypto';
import { serverEnv } from '@/lib/env';
import { privateJson } from '@/lib/http';
import { runLiveNewsRefresh } from '@/lib/live-news';
import { PREVIEW_MODE } from '@/lib/preview';

export const maxDuration = 60;

function hasSecret(req: Request): boolean {
  const secret = (process.env.CRON_SECRET ?? '').trim() || serverEnv().internalToken;
  if (!secret) return false;
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim() || (req.headers.get('x-cron-secret') ?? '').trim();
  return token.length === secret.length && timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

/**
 * Fetches the outlets' feeds and publishes new stories. With the cron secret it always runs; any
 * other caller (including Vercel's daily cron without CRON_SECRET) only runs it when the last run is
 * older than 30 minutes, so the route cannot be used to hammer the outlets.
 */
export async function GET(req: Request) {
  if (PREVIEW_MODE) return privateJson({ ok: true, skipped: true });
  const result = await runLiveNewsRefresh({ force: hasSecret(req) });
  return privateJson({ ok: true, ran: result !== null, ...(result ?? {}) });
}
