import { claimShopTask, getDb, listShopTasksForUser, listShopUserWalletTx } from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import { resolveOrCreateShopUser } from '@/lib/shop-server';

export async function POST(req: Request) {
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const taskId = String(body.taskId ?? '').trim();
  if (!taskId) return apiError(400, 'invalid_input', 'taskId is required.');

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);
    const result = await claimShopTask(db, { userId: user.id, taskId });
    const [tasks, walletTx] = await Promise.all([
      listShopTasksForUser(db, user.id),
      listShopUserWalletTx(db, user.id, 40),
    ]);
    return privateJson({ ...result, tasks, walletTx });
  } catch (err) {
    return apiError(400, 'task_claim_failed', err instanceof Error ? err.message : 'امکان دریافت پاداش وجود ندارد.');
  }
}
