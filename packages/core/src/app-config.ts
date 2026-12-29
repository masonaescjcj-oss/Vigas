import { z } from 'zod';

/**
 * Remote config for the mobile apps, edited at /admin/app and served by GET /api/app/config.
 * The app reads it on launch, so these settings change without a store update.
 *
 * Every field has a default: a partial or older stored value still parses, and the app keeps
 * working with the defaults when the server cannot be reached.
 */

const localized = z.object({
  en: z.string().max(600).default(''),
  fa: z.string().max(600).default(''),
});

const versionString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+){0,2}$/, 'Use a version like 1.2.0');

const micros = z.number().int().min(0).max(1_000_000_000_000);

/**
 * A model sold below the price people pay elsewhere. The app shows the list price struck through
 * next to the live Vigas price from the catalogue, so only the list price is stored here.
 */
export const modelDealSchema = z.object({
  modelId: z.string().trim().min(1).max(120),
  /** List price elsewhere (usually the maker's own API), per million input tokens. */
  listInputPerMillionMicros: micros,
  /** List price elsewhere, per million output tokens. */
  listOutputPerMillionMicros: micros,
  /** Optional short tag such as "Launch week". */
  label: z.object({ en: z.string().max(40).default(''), fa: z.string().max(40).default('') }).prefault({}),
});

export type ModelDeal = z.infer<typeof modelDealSchema>;

/** What `vigas/auto` answers with until an admin picks another model. */
export const DEFAULT_AUTO_MODEL_ID = 'google/gemini-4-hydrogen';

export const appRemoteConfigSchema = z.object({
  /** Builds older than this must update before they can be used. Empty = no forced update. */
  minAppVersion: z.union([versionString, z.literal('')]).default(''),
  /** Builds older than this see a dismissible "update available" note. */
  latestAppVersion: z.union([versionString, z.literal('')]).default(''),
  storeUrls: z
    .object({
      android: z.string().max(400).default(''),
      ios: z.string().max(400).default(''),
    })
    .prefault({}),
  /**
   * Shown on the wallet screen instead of any purchase flow. Store rules (Google Play billing,
   * App Store 3.1.1) forbid in-app purchase buttons or links to outside payment, so the text
   * stays neutral and only says where the account is managed.
   */
  billingNotice: localized.prefault({
    en: 'Credits and billing are managed in your Vigas account on the web. Your balance, keys and usage sync here automatically.',
    fa: 'اعتبار و صورت‌حساب از حساب ویگاس شما در وب مدیریت می‌شود. موجودی، کلیدها و مصرف اینجا خودکار همگام می‌شوند.',
  }),
  announcement: z
    .object({
      enabled: z.boolean().default(false),
      /** Changing the id shows a dismissed announcement again. */
      id: z.string().max(60).default('a1'),
      tone: z.enum(['info', 'success', 'warning']).default('info'),
      text: localized.prefault({}),
      /** Optional in-app route, e.g. /news/some-slug or /tools. External URLs are not allowed. */
      route: z
        .string()
        .max(200)
        .regex(/^(\/[A-Za-z0-9/_\-.[\]]*)?$/, 'Use an in-app path such as /tools')
        .default(''),
    })
    .prefault({}),
  maintenance: z
    .object({
      enabled: z.boolean().default(false),
      message: localized.prefault({}),
    })
    .prefault({}),
  /** Models shown as "Most used on Vigas API" on the ranks screen (best sellers, not only top rated). */
  featuredModelIds: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  /** Discounted models: a "Deals" row on the home screen, a deals page and struck list prices. */
  deals: z
    .object({
      enabled: z.boolean().default(true),
      items: z.array(modelDealSchema).max(24).default([]),
    })
    .prefault({}),
  /**
   * Show the welcome screens and ask for an account before the app opens. Turn it off to let
   * people browse first (App Store guideline 5.1.1 prefers that for non-account features).
   */
  requireSignIn: z.boolean().default(true),
  /** Model a new chat starts with. Empty = the server's default. */
  defaultChatModel: z.string().trim().max(120).default(''),
  /**
   * Model that answers when someone picks `vigas/auto` (app, web chat and the API). When it has no
   * working provider key, auto falls back to the other auto-eligible models.
   */
  autoModel: z.string().trim().min(1).max(120).catch(DEFAULT_AUTO_MODEL_ID).default(DEFAULT_AUTO_MODEL_ID),
  /** Hide whole sections without shipping a build. */
  features: z
    .object({
      news: z.boolean().default(true),
      tools: z.boolean().default(true),
      ranks: z.boolean().default(true),
      chat: z.boolean().default(true),
      apiKeys: z.boolean().default(true),
    })
    .prefault({}),
});

export type AppRemoteConfig = z.infer<typeof appRemoteConfigSchema>;

export interface AppConfigResponse {
  config: AppRemoteConfig;
  updatedAt: string | null;
}

export const DEFAULT_APP_CONFIG: AppRemoteConfig = appRemoteConfigSchema.parse({});

/** Parses a stored or submitted value; anything invalid falls back to the defaults. */
export function normalizeAppConfig(raw: unknown): AppRemoteConfig {
  const parsed = appRemoteConfigSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : DEFAULT_APP_CONFIG;
}

/**
 * Whole percent saved against the list price, comparing input + output per million tokens.
 * 0 when there is no saving (or no list price), so callers can hide the deal.
 */
export function dealSavingsPercent(
  deal: Pick<ModelDeal, 'listInputPerMillionMicros' | 'listOutputPerMillionMicros'>,
  ours: { inputPerMillionMicros: number; outputPerMillionMicros: number },
): number {
  const list = deal.listInputPerMillionMicros + deal.listOutputPerMillionMicros;
  const price = ours.inputPerMillionMicros + ours.outputPerMillionMicros;
  if (list <= 0 || price >= list) return 0;
  return Math.floor(((list - price) * 100) / list);
}

/** The deepest discount the admin's "% off" field accepts. */
export const MAX_DEAL_PERCENT = 90;

/**
 * List prices that make `ours` read as `pct` percent off (1 to MAX_DEAL_PERCENT). Rounded up to the
 * micro-dollar, so dealSavingsPercent gives back `pct` exactly.
 */
export function dealListPricesForPercent(
  ours: { inputPerMillionMicros: number; outputPerMillionMicros: number },
  pct: number,
): Pick<ModelDeal, 'listInputPerMillionMicros' | 'listOutputPerMillionMicros'> {
  const p = Math.min(MAX_DEAL_PERCENT, Math.max(1, Math.round(pct)));
  const list = (micros: number) => Math.ceil((micros * 100) / (100 - p));
  return { listInputPerMillionMicros: list(ours.inputPerMillionMicros), listOutputPerMillionMicros: list(ours.outputPerMillionMicros) };
}

/** -1 when a < b, 0 when equal, 1 when a > b. Missing parts count as 0 ("1.2" == "1.2.0"). */
export function compareAppVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export type AppUpdateState = 'ok' | 'available' | 'required';

export function appUpdateState(config: AppRemoteConfig, currentVersion: string): AppUpdateState {
  if (config.minAppVersion && compareAppVersions(currentVersion, config.minAppVersion) < 0) return 'required';
  if (config.latestAppVersion && compareAppVersions(currentVersion, config.latestAppVersion) < 0) return 'available';
  return 'ok';
}
