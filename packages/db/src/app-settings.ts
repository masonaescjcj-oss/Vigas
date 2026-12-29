import { normalizeAppConfig, type AppConfigResponse, type AppRemoteConfig } from '@vigas/core';
import { sql } from 'drizzle-orm';
import type { Db } from './client';

/**
 * Key/value settings edited from the admin (e.g. the mobile apps' remote config).
 * Created at runtime by idempotent DDL, like the shop and upstream tables.
 */
let ensured = false;
let ensurePromise: Promise<void> | null = null;

export async function ensureAppSettingsTable(db: Db): Promise<void> {
  if (ensured) return;
  ensurePromise ??= (async () => {
    await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "vigas"`);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."app_settings" (
        "key" text PRIMARY KEY NOT NULL,
        "value" jsonb NOT NULL,
        "updated_by" text,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      )
    `);
    ensured = true;
  })().catch((err) => {
    ensurePromise = null;
    throw err;
  });
  return ensurePromise;
}

const MOBILE_CONFIG_KEY = 'mobile_app';

function rowsOf(result: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  const rows = (result as { rows?: unknown })?.rows;
  return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
}

export async function getAppConfig(db: Db): Promise<AppConfigResponse> {
  await ensureAppSettingsTable(db);
  const result = await db.execute(
    sql`SELECT "value", "updated_at" FROM "vigas"."app_settings" WHERE "key" = ${MOBILE_CONFIG_KEY} LIMIT 1`,
  );
  const row = rowsOf(result)[0];
  if (!row) return { config: normalizeAppConfig(null), updatedAt: null };
  const updated = row.updated_at;
  return {
    config: normalizeAppConfig(row.value),
    updatedAt: updated instanceof Date ? updated.toISOString() : updated ? String(updated) : null,
  };
}

/** Stores an already validated config (parse it with `appRemoteConfigSchema` first). */
export async function saveAppConfig(db: Db, config: AppRemoteConfig, updatedBy: string | null): Promise<AppConfigResponse> {
  await ensureAppSettingsTable(db);
  const value = JSON.stringify(config);
  await db.execute(sql`
    INSERT INTO "vigas"."app_settings" ("key", "value", "updated_by", "updated_at")
    VALUES (${MOBILE_CONFIG_KEY}, ${value}::jsonb, ${updatedBy}, now())
    ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_by" = EXCLUDED."updated_by", "updated_at" = now()
  `);
  return getAppConfig(db);
}
