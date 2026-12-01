import {
  findFigmaTaskById,
  getDb,
  getUserEngagementSnapshot,
  performShopTaskAction,
  type ShopEdition,
} from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { checkTelegramChatMembership, resolveOrCreateShopUser, shopBotToken } from '@/lib/shop-server';

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const taskId = String(body.taskId ?? '').trim();
  const action = body.action === 'start' ? 'start' : body.action === 'verify' ? 'verify' : null;
  const email = typeof body.email === 'string' ? body.email.trim() : undefined;
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';

  if (!taskId || !action) {
    return apiError(400, 'invalid_input', 'taskId and action ("start" | "verify") are required.');
  }

  const found = findFigmaTaskById(taskId);
  if (!found) {
    return apiError(404, 'not_found', 'تسک مورد نظر یافت نشد.');
  }

  if (PREVIEW_MODE) {
    return privateJson({
      ok: true,
      previewMode: true,
      status: action === 'start' ? 'started' : found.task.needsEmail && !found.task.instant ? 'review' : 'done',
    });
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
      preferredEdition: edition,
    });

    let botVerified: boolean | undefined;
    if (action === 'verify' && (found.task.kind === 'channel' || found.task.kind === 'group')) {
      if (user.tgId && shopBotToken() && found.task.handle.startsWith('@')) {
        const res = await checkTelegramChatMembership(user.tgId, found.task.handle);
        if (res === 'joined') botVerified = true;
        else if (res === 'not_joined') botVerified = false;
      }
    }

    const result = await performShopTaskAction(db, {
      userId: user.id,
      taskId,
      action,
      email,
      botVerified,
      edition,
    });

    const engagement = await getUserEngagementSnapshot(db, user.id);
    return privateJson({ ok: true, ...result, engagement });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطا در ثبت وضعیت تسک.';
    if (msg.includes('password authentication') || msg.includes('ECONNREFUSED') || msg.includes('Failed query')) {
      return privateJson({
        ok: true,
        previewMode: true,
        status: action === 'start' ? 'started' : found.task.needsEmail && !found.task.instant ? 'review' : 'done',
      });
    }
    return apiError(400, 'task_action_failed', msg);
  }
}
