import {
  getDb,
  getShopUserSummary,
  getUserEngagementSnapshot,
  listShopOrdersForUser,
  performShopQuestAction,
  type ShopEdition,
} from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { resolveOrCreateShopUser, isShopDbDown, SHOP_DB_DOWN_MESSAGE } from '@/lib/shop-server';

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const questId = String(body.questId ?? '').trim();
  const action = body.action === 'open' ? 'open' : body.action === 'claim' ? 'claim' : null;
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';

  if (!questId || !action) {
    return apiError(400, 'invalid_input', 'questId and action ("open" | "claim") are required.');
  }

  if (PREVIEW_MODE) {
    return privateJson({ ok: true, previewMode: true, status: action === 'open' ? 'open' : 'claimed' });
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
      preferredEdition: edition,
    });
    const result = await performShopQuestAction(db, { userId: user.id, questId, action, edition });
    const [freshUser, engagement, orders] = await Promise.all([
      getShopUserSummary(db, user.id),
      getUserEngagementSnapshot(db, user.id),
      listShopOrdersForUser(db, user.id, 40),
    ]);
    return privateJson({ ok: true, ...result, user: freshUser, engagement, orders });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطا در عملیات باکس جایزه.';
    if (isShopDbDown(err)) {
      console.error('[shop] database unavailable', err);
      return apiError(503, 'store_unavailable', SHOP_DB_DOWN_MESSAGE[edition === 'en' ? 'en' : 'fa']);
    }
    return apiError(400, 'quest_action_failed', msg);
  }
}
