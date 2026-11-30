import { getDb, getShopSettings, updateShopUserGateStatus } from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { resolveOrCreateShopUser, verifyUserJoinGate } from '@/lib/shop-server';

export async function POST(req: Request) {
  if (PREVIEW_MODE) {
    return privateJson({ channelJoined: true, groupJoined: true, gatePassed: true });
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
    });
    const settings = await getShopSettings(db);
    const verified = await verifyUserJoinGate(
      settings,
      user.tgId,
      { channelJoined: user.channelJoined, groupJoined: user.groupJoined },
      { explicitConfirm: true },
    );
    await updateShopUserGateStatus(db, user.id, verified);

    return privateJson({
      channelJoined: verified.channelJoined,
      groupJoined: verified.groupJoined,
      gatePassed: verified.channelJoined && verified.groupJoined,
    });
  } catch (err) {
    return apiError(400, 'gate_check_failed', err instanceof Error ? err.message : 'Could not check membership.');
  }
}
