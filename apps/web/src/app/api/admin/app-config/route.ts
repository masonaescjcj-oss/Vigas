import { appRemoteConfigSchema } from '@vigas/core';
import { getAppConfig, getDb, saveAppConfig } from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { invalidateDynamicRoutingState } from '@/lib/dynamic-router';
import { privateJson, readJson } from '@/lib/http';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  try {
    return privateJson(await getAppConfig(getDb()));
  } catch (err) {
    return adminErrorResponse(err);
  }
}

export async function PUT(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const body = await readJson(req, appRemoteConfigSchema);
  if (!body.ok) return body.res;
  try {
    const saved = await saveAppConfig(getDb(), body.data, auth.user.email);
    // The auto model takes effect on the next chat (other instances pick it up within seconds).
    invalidateDynamicRoutingState();
    return privateJson(saved);
  } catch (err) {
    return adminErrorResponse(err);
  }
}
