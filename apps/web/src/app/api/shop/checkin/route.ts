import {
  getDb,
  getShopUserSummary,
  getUserEngagementSnapshot,
  performShopDailyCheckin,
  type ShopEdition,
} from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { resolveOrCreateShopUser } from '@/lib/shop-server';

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';

  if (PREVIEW_MODE) {
    return privateJson({ ok: true, previewMode: true, checkedToday: true, checkinDays: 4, rewardUsd: 0.1, rewardIrt: 10_000 });
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
      preferredEdition: edition,
    });
    const result = await performShopDailyCheckin(db, { userId: user.id, edition });
    const [freshUser, engagement] = await Promise.all([
      getShopUserSummary(db, user.id),
      getUserEngagementSnapshot(db, user.id),
    ]);
    return privateJson({ ok: true, ...result, user: freshUser, engagement });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطا در ثبت حضور روزانه.';
    if (msg.includes('password authentication') || msg.includes('ECONNREFUSED') || msg.includes('Failed query')) {
      return privateJson({ ok: true, previewMode: true, checkedToday: true, checkinDays: 4, rewardUsd: 0.1, rewardIrt: 10_000 });
    }
    return apiError(400, 'checkin_failed', msg);
  }
}
