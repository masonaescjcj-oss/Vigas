import { normalizeAppConfig, type AppConfigResponse } from '@vigas/core';
import { getAppConfig, getDb } from '@vigas/db';
import { publicJson } from '@/lib/http';

/**
 * Remote config for the Android and iOS apps (edited at /admin/app).
 * Never fails: without a database the apps get the defaults.
 */
export async function GET() {
  let body: AppConfigResponse;
  try {
    body = await getAppConfig(getDb());
  } catch {
    body = { config: normalizeAppConfig(null), updatedAt: null };
  }
  return publicJson(body, 60);
}
