import { sql } from 'drizzle-orm';
import { randomId } from '@vigas/core/server';
import { AdminInputError } from './admin';
import type { Db } from './client';
import { decryptUpstreamKey, encryptUpstreamKey } from './providers';
import {
  SHOP_DEFAULT_SETTINGS,
  SHOP_SEED_CATEGORIES,
  SHOP_SEED_PRODUCTS,
  SHOP_SEED_TASKS,
  type ShopCoverTheme,
  type ShopCurrency,
  type ShopDeliveryType,
  type ShopEdition,
  type ShopPriceMode,
  type ShopSection,
  type ShopSettingsData,
  type ShopSupplierType,
} from './shop-seed';

export * from './shop-seed';

export type ShopPaymentMethod = 'wallet' | 'avexpay' | 'oxapay' | 'card' | 'stars';
export type ShopOrderStatus = 'awaiting_payment' | 'pending_review' | 'paid' | 'delivered' | 'rejected' | 'refunded';

export interface ShopMediaRow {
  id: string;
  mimeType: string;
  dataBase64: string;
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ShopVariantView {
  id: string;
  productSlug: string;
  titleFa: string;
  titleEn: string;
  subtitleFa: string;
  subtitleEn: string;
  durationLabelFa: string;
  durationLabelEn: string;
  priceUsdMicros: number;
  priceIrtManual: number | null;
  resolvedIrt: number;
  costUsdMicros: number;
  profitMarginPct: number;
  priceMode: ShopPriceMode;
  supplierType: ShopSupplierType;
  supplierProductId: string;
  requiresEmailActivation: boolean;
  priceStarsManual: number | null;
  resolvedStars: number;
  deliveryType: ShopDeliveryType;
  creditUsdMicros: number;
  availableStock: number;
  maxQty: number;
  sortOrder: number;
  enabled: boolean;
}

export interface ShopProductView {
  slug: string;
  categorySlug: string;
  section: ShopSection;
  brand: string;
  brandColor: string;
  coverTheme: ShopCoverTheme;
  imageUrl: string;
  supplierType: ShopSupplierType;
  supplierProductId: string;
  profitMarginPct: number;
  priceMode: ShopPriceMode;
  deliverableTitleFa: string;
  deliverableTitleEn: string;
  deliverableFormatSample: string;
  postPurchaseNoteFa: string;
  postPurchaseNoteEn: string;
  titleFa: string;
  titleEn: string;
  subtitleFa: string;
  subtitleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  badgeFa: string;
  badgeEn: string;
  heroPills: string[];
  featuresFa: string[];
  featuresEn: string[];
  warrantyFa: string;
  warrantyEn: string;
  requiresInput: boolean;
  inputLabelFa: string;
  inputLabelEn: string;
  inputPlaceholder: string;
  rating: number;
  soldCount: number;
  todaysPick: boolean;
  featured: boolean;
  enabled: boolean;
  sortOrder: number;
  minIrt: number;
  maxIrt: number;
  minUsdMicros: number;
  maxUsdMicros: number;
  totalStock: number;
  variants: ShopVariantView[];
}

export interface ShopCategoryView {
  slug: string;
  titleFa: string;
  titleEn: string;
  icon: string;
  section: ShopSection;
  sortOrder: number;
  enabled: boolean;
  productCount: number;
}

export interface ShopCatalogData {
  settings: ShopSettingsData;
  categories: ShopCategoryView[];
  products: ShopProductView[];
}

export interface ShopWalletSummary {
  cashIrt: number;
  bonusIrt: number;
  totalIrt: number;
  cashUsdMicros: number;
  bonusUsdMicros: number;
  totalUsdMicros: number;
}

export interface ShopUserSummary {
  id: string;
  tgId: string | null;
  tgUsername: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl: string | null;
  edition: ShopEdition;
  email: string | null;
  vigasUserId: string | null;
  refCode: string;
  referredBy: string | null;
  referralCount: number;
  channelJoined: boolean;
  groupJoined: boolean;
  streakDays: number;
  lastCheckinDay: string | null;
  ordersCount: number;
  isBanned: boolean;
  wallet: ShopWalletSummary;
}

export interface ShopWalletTxView {
  id: string;
  currency: ShopCurrency;
  bucket: 'cash' | 'bonus';
  kind: string;
  amount: number;
  titleFa: string;
  titleEn: string;
  createdAt: string;
}

export interface ShopTaskView {
  id: string;
  kind: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  targetUrl: string;
  icon: string;
  imageUrl: string;
  handle: string;
  color: string;
  needsEmail: boolean;
  instant: boolean;
  prizeType: 'cash' | 'product' | 'discount' | 'none';
  prizePayload: Record<string, unknown> | null;
  rewardIrt: number;
  rewardUsdMicros: number;
  repeatableDaily: boolean;
  claimed: boolean;
  canClaim: boolean;
  sortOrder: number;
  enabled: boolean;
}

export interface ShopOrderView {
  id: string;
  userId: string;
  userDisplay?: string;
  tgId?: string | null;
  edition: ShopEdition;
  currency: ShopCurrency;
  kind: 'product' | 'wallet_topup';
  productSlug: string | null;
  variantId: string | null;
  titleFa: string;
  titleEn: string;
  qty: number;
  customerInput: string;
  unitPrice: number;
  subtotal: number;
  couponCode: string | null;
  couponDiscount: number;
  bonusUsed: number;
  walletCashUsed: number;
  payableAmount: number;
  payableUsdMicros: number;
  payableIrt: number;
  payableStars: number;
  paymentMethod: ShopPaymentMethod;
  paymentRef: string | null;
  checkoutUrl: string | null;
  cardLast4: string | null;
  status: ShopOrderStatus;
  deliveryType: ShopDeliveryType;
  deliveryPayload: string | null;
  supplierType: string | null;
  supplierOrderId: string | null;
  supplierStatus: string | null;
  supplierError: string | null;
  activationInstructions: string | null;
  postPurchaseNote: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopOrderQuote {
  edition: ShopEdition;
  currency: ShopCurrency;
  qty: number;
  unitPrice: number;
  subtotal: number;
  couponCode: string | null;
  couponDiscount: number;
  bonusUsed: number;
  walletCashUsed: number;
  payableAmount: number;
  payableIrt: number;
  payableUsdMicros: number;
  payableStars: number;
}

let ensuredShop = false;
let ensureShopPromise: Promise<void> | null = null;

function roundIrt(raw: number): number {
  if (raw <= 0) return 0;
  return Math.max(1_000, Math.round(raw / 1_000) * 1_000);
}

export function computeMarginPriceUsdMicros(costUsdMicros: number, profitMarginPct: number): number {
  const safeCost = Math.max(0, Number(costUsdMicros) || 0);
  const safeMargin = Math.max(0, Math.min(1000, Number(profitMarginPct) || 0));
  if (safeCost <= 0) return 0;
  const raw = safeCost * (1 + safeMargin / 100);
  // Round cleanly to nearest cent ($0.01 = 10_000 micros), minimum $0.05 for selling items
  return Math.max(50_000, Math.round(raw / 10_000) * 10_000);
}

export function resolveVariantIrt(priceUsdMicros: number, manualIrt: number | null | undefined, rate: number): number {
  if (manualIrt && manualIrt > 0) return Math.round(manualIrt);
  return roundIrt((priceUsdMicros / 1_000_000) * rate);
}

export function resolveVariantStars(priceUsdMicros: number, manualStars: number | null | undefined, starsPerUsd: number): number {
  if (manualStars && manualStars > 0) return Math.round(manualStars);
  return Math.max(1, Math.round((priceUsdMicros / 1_000_000) * starsPerUsd));
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((x) => String(x));
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x));
    } catch {
      return [];
    }
  }
  return [];
}

function utcDayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function makeOrderCode(): string {
  const now = new Date();
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = randomId('').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase();
  return `ORD-${ymd}-${rand}`;
}

function makeRefCode(seed: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  const extra = randomId('').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
  return `VG${clean}${extra}`;
}

/**
 * Self-bootstraps all `vigas.shop_*` tables and seeds default catalog/tasks/coupons idempotently.
 * Never touches `public` or any non-`vigas` schema.
 */
export async function ensureShopTables(db: Db): Promise<void> {
  if (ensuredShop) return;
  ensureShopPromise ??= (async () => {
    await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "vigas"`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_settings" (
        "id" text PRIMARY KEY NOT NULL DEFAULT 'default',
        "shop_name_fa" text NOT NULL DEFAULT 'ویگاس استور',
        "shop_name_en" text NOT NULL DEFAULT 'Vigas Store',
        "bot_username" text NOT NULL DEFAULT 'vigasai',
        "channel_username" text NOT NULL DEFAULT 'VigasChannel',
        "channel_url" text NOT NULL DEFAULT 'https://t.me/VigasChannel',
        "group_username" text NOT NULL DEFAULT 'VigasGroup',
        "group_url" text NOT NULL DEFAULT 'https://t.me/VigasGroup',
        "support_username" text NOT NULL DEFAULT 'VigasSupport',
        "require_join_tg" boolean NOT NULL DEFAULT true,
        "require_join_web" boolean NOT NULL DEFAULT false,
        "usd_to_irt_rate" integer NOT NULL DEFAULT 92000,
        "stars_per_usd" integer NOT NULL DEFAULT 55,
        "max_bonus_pct" integer NOT NULL DEFAULT 30,
        "referral_pct" integer NOT NULL DEFAULT 5,
        "daily_bonus_cap_irt" bigint NOT NULL DEFAULT 250000,
        "daily_bonus_cap_usd_micros" bigint NOT NULL DEFAULT 3000000,
        "card_number" text NOT NULL DEFAULT '',
        "card_holder" text NOT NULL DEFAULT '',
        "bank_name" text NOT NULL DEFAULT 'بانک سامان',
        "usdt_trc20_address" text NOT NULL DEFAULT '',
        "ton_address" text NOT NULL DEFAULT '',
        "oxapay_merchant_key_enc" text NOT NULL DEFAULT '',
        "promo_banner_fa" text NOT NULL DEFAULT '',
        "promo_banner_en" text NOT NULL DEFAULT '',
        "promo_code" text NOT NULL DEFAULT 'VIGAS10',
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_categories" (
        "slug" text PRIMARY KEY NOT NULL,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "icon" text NOT NULL DEFAULT 'spark',
        "section" text NOT NULL DEFAULT 'services',
        "sort_order" integer NOT NULL DEFAULT 100,
        "enabled" boolean NOT NULL DEFAULT true
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_products" (
        "slug" text PRIMARY KEY NOT NULL,
        "category_slug" text NOT NULL,
        "section" text NOT NULL DEFAULT 'services',
        "brand" text NOT NULL,
        "brand_color" text NOT NULL DEFAULT '#FF6A1A',
        "cover_theme" text NOT NULL DEFAULT 'light',
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "subtitle_fa" text NOT NULL DEFAULT '',
        "subtitle_en" text NOT NULL DEFAULT '',
        "description_fa" text NOT NULL DEFAULT '',
        "description_en" text NOT NULL DEFAULT '',
        "badge_fa" text NOT NULL DEFAULT '',
        "badge_en" text NOT NULL DEFAULT '',
        "hero_pills" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "features_fa" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "features_en" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "warranty_fa" text NOT NULL DEFAULT '',
        "warranty_en" text NOT NULL DEFAULT '',
        "requires_input" boolean NOT NULL DEFAULT false,
        "input_label_fa" text NOT NULL DEFAULT '',
        "input_label_en" text NOT NULL DEFAULT '',
        "input_placeholder" text NOT NULL DEFAULT '',
        "rating" real NOT NULL DEFAULT 5.0,
        "sold_count" integer NOT NULL DEFAULT 0,
        "todays_pick" boolean NOT NULL DEFAULT false,
        "featured" boolean NOT NULL DEFAULT false,
        "enabled" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 100,
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_variants" (
        "id" text PRIMARY KEY NOT NULL,
        "product_slug" text NOT NULL REFERENCES "vigas"."shop_products"("slug") ON DELETE CASCADE,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "subtitle_fa" text NOT NULL DEFAULT '',
        "subtitle_en" text NOT NULL DEFAULT '',
        "duration_label_fa" text NOT NULL DEFAULT '۱ ماهه',
        "duration_label_en" text NOT NULL DEFAULT '1 Month',
        "price_usd_micros" bigint NOT NULL,
        "price_irt" bigint,
        "cost_usd_micros" bigint NOT NULL DEFAULT 0,
        "price_stars" integer,
        "delivery_type" text NOT NULL DEFAULT 'manual',
        "credit_usd_micros" bigint NOT NULL DEFAULT 0,
        "manual_stock" integer NOT NULL DEFAULT 20,
        "max_qty" integer NOT NULL DEFAULT 10,
        "sort_order" integer NOT NULL DEFAULT 100,
        "enabled" boolean NOT NULL DEFAULT true
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_variants_product_idx" ON "vigas"."shop_variants" ("product_slug", "sort_order")`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_stock_items" (
        "id" text PRIMARY KEY NOT NULL,
        "variant_id" text NOT NULL REFERENCES "vigas"."shop_variants"("id") ON DELETE CASCADE,
        "secret_payload_enc" text NOT NULL,
        "status" text NOT NULL DEFAULT 'available',
        "order_id" text,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "sold_at" timestamp with time zone
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_stock_avail_idx" ON "vigas"."shop_stock_items" ("variant_id", "status")`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_users" (
        "id" text PRIMARY KEY NOT NULL,
        "tg_id" text UNIQUE,
        "tg_username" text,
        "first_name" text NOT NULL DEFAULT 'کاربر',
        "last_name" text,
        "photo_url" text,
        "language_code" text NOT NULL DEFAULT 'fa',
        "edition" text NOT NULL DEFAULT 'fa',
        "email" text,
        "vigas_user_id" text,
        "ref_code" text NOT NULL UNIQUE,
        "referred_by" text,
        "referral_rewarded" boolean NOT NULL DEFAULT false,
        "channel_joined" boolean NOT NULL DEFAULT false,
        "group_joined" boolean NOT NULL DEFAULT false,
        "gate_verified_at" timestamp with time zone,
        "streak_days" integer NOT NULL DEFAULT 0,
        "last_checkin_day" text,
        "orders_count" integer NOT NULL DEFAULT 0,
        "is_banned" boolean NOT NULL DEFAULT false,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_users_ref_by_idx" ON "vigas"."shop_users" ("referred_by")`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_wallets" (
        "user_id" text PRIMARY KEY NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "cash_irt" bigint NOT NULL DEFAULT 0,
        "bonus_irt" bigint NOT NULL DEFAULT 0,
        "cash_usd_micros" bigint NOT NULL DEFAULT 0,
        "bonus_usd_micros" bigint NOT NULL DEFAULT 0,
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_wallet_tx" (
        "id" text PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "currency" text NOT NULL,
        "bucket" text NOT NULL,
        "kind" text NOT NULL,
        "amount" bigint NOT NULL,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "reference" text UNIQUE,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_wallet_tx_user_idx" ON "vigas"."shop_wallet_tx" ("user_id", "created_at" DESC)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_coupons" (
        "code" text PRIMARY KEY NOT NULL,
        "kind" text NOT NULL DEFAULT 'percent',
        "percent_off" integer NOT NULL DEFAULT 10,
        "amount_irt" bigint NOT NULL DEFAULT 0,
        "amount_usd_micros" bigint NOT NULL DEFAULT 0,
        "min_order_irt" bigint NOT NULL DEFAULT 0,
        "min_order_usd_micros" bigint NOT NULL DEFAULT 0,
        "max_uses" integer,
        "used_count" integer NOT NULL DEFAULT 0,
        "first_order_only" boolean NOT NULL DEFAULT false,
        "enabled" boolean NOT NULL DEFAULT true,
        "expires_at" timestamp with time zone,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_orders" (
        "id" text PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id"),
        "edition" text NOT NULL DEFAULT 'fa',
        "currency" text NOT NULL DEFAULT 'irt',
        "kind" text NOT NULL DEFAULT 'product',
        "product_slug" text,
        "variant_id" text,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "qty" integer NOT NULL DEFAULT 1,
        "customer_input" text NOT NULL DEFAULT '',
        "unit_price" bigint NOT NULL DEFAULT 0,
        "subtotal" bigint NOT NULL DEFAULT 0,
        "coupon_code" text,
        "coupon_discount" bigint NOT NULL DEFAULT 0,
        "bonus_used" bigint NOT NULL DEFAULT 0,
        "wallet_cash_used" bigint NOT NULL DEFAULT 0,
        "payable_amount" bigint NOT NULL DEFAULT 0,
        "payable_usd_micros" bigint NOT NULL DEFAULT 0,
        "payable_irt" bigint NOT NULL DEFAULT 0,
        "payable_stars" integer NOT NULL DEFAULT 0,
        "cogs_usd_micros" bigint NOT NULL DEFAULT 0,
        "payment_method" text NOT NULL DEFAULT 'wallet',
        "payment_ref" text,
        "checkout_url" text,
        "card_last4" text,
        "status" text NOT NULL DEFAULT 'awaiting_payment',
        "delivery_type" text NOT NULL DEFAULT 'manual',
        "delivery_payload" text,
        "admin_note" text,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_orders_user_idx" ON "vigas"."shop_orders" ("user_id", "created_at" DESC)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_orders_status_idx" ON "vigas"."shop_orders" ("status", "created_at" DESC)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "shop_orders_payref_idx" ON "vigas"."shop_orders" ("payment_ref")`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_tasks" (
        "id" text PRIMARY KEY NOT NULL,
        "kind" text NOT NULL,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "description_fa" text NOT NULL DEFAULT '',
        "description_en" text NOT NULL DEFAULT '',
        "target_url" text NOT NULL DEFAULT '',
        "icon" text NOT NULL DEFAULT 'spark',
        "reward_irt" bigint NOT NULL DEFAULT 20000,
        "reward_usd_micros" bigint NOT NULL DEFAULT 200000,
        "repeatable_daily" boolean NOT NULL DEFAULT false,
        "sort_order" integer NOT NULL DEFAULT 100,
        "enabled" boolean NOT NULL DEFAULT true
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_task_claims" (
        "id" text PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "task_id" text NOT NULL REFERENCES "vigas"."shop_tasks"("id") ON DELETE CASCADE,
        "claim_key" text NOT NULL,
        "currency" text NOT NULL,
        "reward_amount" bigint NOT NULL,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(
      sql`CREATE UNIQUE INDEX IF NOT EXISTS "shop_task_claims_uniq_idx" ON "vigas"."shop_task_claims" ("user_id", "task_id", "claim_key")`,
    );

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_media" (
        "id" text PRIMARY KEY NOT NULL,
        "mime_type" text NOT NULL,
        "data_base64" text NOT NULL,
        "filename" text NOT NULL DEFAULT '',
        "size_bytes" integer NOT NULL DEFAULT 0,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    // Idempotent column upgrades for ProdSeller API, profit margins, post-purchase delivery, and custom images
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_settings"
      ADD COLUMN IF NOT EXISTS "prodseller_api_key_enc" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "default_profit_margin_pct" numeric(6,2) NOT NULL DEFAULT 30,
      ADD COLUMN IF NOT EXISTS "low_balance_alert_usd" numeric(10,2) NOT NULL DEFAULT 10
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_products"
      ADD COLUMN IF NOT EXISTS "image_url" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "supplier_type" text NOT NULL DEFAULT 'manual',
      ADD COLUMN IF NOT EXISTS "supplier_product_id" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "profit_margin_pct" numeric(6,2) NOT NULL DEFAULT 30,
      ADD COLUMN IF NOT EXISTS "price_mode" text NOT NULL DEFAULT 'margin_auto',
      ADD COLUMN IF NOT EXISTS "deliverable_title_fa" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "deliverable_title_en" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "deliverable_format_sample" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "post_purchase_note_fa" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "post_purchase_note_en" text NOT NULL DEFAULT ''
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_variants"
      ADD COLUMN IF NOT EXISTS "supplier_type" text NOT NULL DEFAULT 'manual',
      ADD COLUMN IF NOT EXISTS "supplier_product_id" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "profit_margin_pct" numeric(6,2) NOT NULL DEFAULT 30,
      ADD COLUMN IF NOT EXISTS "price_mode" text NOT NULL DEFAULT 'margin_auto',
      ADD COLUMN IF NOT EXISTS "requires_email_activation" boolean NOT NULL DEFAULT false
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_orders"
      ADD COLUMN IF NOT EXISTS "supplier_type" text,
      ADD COLUMN IF NOT EXISTS "supplier_order_id" text,
      ADD COLUMN IF NOT EXISTS "supplier_status" text,
      ADD COLUMN IF NOT EXISTS "supplier_error" text,
      ADD COLUMN IF NOT EXISTS "activation_instructions" text,
      ADD COLUMN IF NOT EXISTS "post_purchase_note" text
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_tasks"
      ADD COLUMN IF NOT EXISTS "image_url" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "handle" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "color" text NOT NULL DEFAULT '#ff5b1f',
      ADD COLUMN IF NOT EXISTS "needs_email" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "instant" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "prize_type" text NOT NULL DEFAULT 'cash',
      ADD COLUMN IF NOT EXISTS "prize_payload" jsonb
    `);

    // Seed default settings singleton
    const s = SHOP_DEFAULT_SETTINGS;
    await db.execute(sql`
      INSERT INTO "vigas"."shop_settings" (
        "id", "shop_name_fa", "shop_name_en", "bot_username", "channel_username", "channel_url",
        "group_username", "group_url", "support_username", "require_join_tg", "require_join_web",
        "usd_to_irt_rate", "stars_per_usd", "max_bonus_pct", "referral_pct",
        "daily_bonus_cap_irt", "daily_bonus_cap_usd_micros", "card_number", "card_holder", "bank_name",
        "promo_banner_fa", "promo_banner_en", "promo_code"
      ) VALUES (
        'default', ${s.shopNameFa}, ${s.shopNameEn}, ${s.botUsername}, ${s.channelUsername}, ${s.channelUrl},
        ${s.groupUsername}, ${s.groupUrl}, ${s.supportUsername}, ${s.requireJoinTg}, ${s.requireJoinWeb},
        ${s.usdToIrtRate}, ${s.starsPerUsd}, ${s.maxBonusPct}, ${s.referralPct},
        ${s.dailyBonusCapIrt}, ${s.dailyBonusCapUsdMicros}, ${s.cardNumber}, ${s.cardHolder}, ${s.bankName},
        ${s.promoBannerFa}, ${s.promoBannerEn}, ${s.promoCode}
      ) ON CONFLICT ("id") DO NOTHING
    `);

    // Seed default coupon
    await db.execute(sql`
      INSERT INTO "vigas"."shop_coupons" ("code", "kind", "percent_off", "first_order_only", "enabled")
      VALUES ('VIGAS10', 'percent', 10, true, true)
      ON CONFLICT ("code") DO NOTHING
    `);

    // Seed categories if empty
    const catCountRes = await db.execute<{ cnt: number }>(sql`SELECT count(*)::int AS cnt FROM "vigas"."shop_categories"`);
    if ((catCountRes[0]?.cnt ?? 0) === 0) {
      for (const c of SHOP_SEED_CATEGORIES) {
        await db.execute(sql`
          INSERT INTO "vigas"."shop_categories" ("slug", "title_fa", "title_en", "icon", "section", "sort_order", "enabled")
          VALUES (${c.slug}, ${c.titleFa}, ${c.titleEn}, ${c.icon}, ${c.section}, ${c.sortOrder}, true)
          ON CONFLICT ("slug") DO NOTHING
        `);
      }
    }

    // Seed products & variants if empty
    const prodCountRes = await db.execute<{ cnt: number }>(sql`SELECT count(*)::int AS cnt FROM "vigas"."shop_products"`);
    if ((prodCountRes[0]?.cnt ?? 0) === 0) {
      for (const p of SHOP_SEED_PRODUCTS) {
        await db.execute(sql`
          INSERT INTO "vigas"."shop_products" (
            "slug", "category_slug", "section", "brand", "brand_color", "cover_theme",
            "title_fa", "title_en", "subtitle_fa", "subtitle_en", "description_fa", "description_en",
            "badge_fa", "badge_en", "hero_pills", "features_fa", "features_en",
            "warranty_fa", "warranty_en", "requires_input", "input_label_fa", "input_label_en",
            "input_placeholder", "rating", "sold_count", "todays_pick", "featured", "enabled", "sort_order"
          ) VALUES (
            ${p.slug}, ${p.categorySlug}, ${p.section}, ${p.brand}, ${p.brandColor}, ${p.coverTheme},
            ${p.titleFa}, ${p.titleEn}, ${p.subtitleFa}, ${p.subtitleEn}, ${p.descriptionFa}, ${p.descriptionEn},
            ${p.badgeFa}, ${p.badgeEn}, ${JSON.stringify(p.heroPills)}::jsonb, ${JSON.stringify(p.featuresFa)}::jsonb, ${JSON.stringify(p.featuresEn)}::jsonb,
            ${p.warrantyFa}, ${p.warrantyEn}, ${p.requiresInput}, ${p.inputLabelFa}, ${p.inputLabelEn},
            ${p.inputPlaceholder}, ${p.rating}, ${p.soldCount}, ${p.todaysPick}, ${p.featured}, true, ${p.sortOrder}
          ) ON CONFLICT ("slug") DO NOTHING
        `);
        for (const v of p.variants) {
          await db.execute(sql`
            INSERT INTO "vigas"."shop_variants" (
              "id", "product_slug", "title_fa", "title_en", "subtitle_fa", "subtitle_en",
              "duration_label_fa", "duration_label_en", "price_usd_micros", "price_irt",
              "cost_usd_micros", "price_stars", "delivery_type", "credit_usd_micros",
              "manual_stock", "max_qty", "sort_order", "enabled"
            ) VALUES (
              ${v.id}, ${p.slug}, ${v.titleFa}, ${v.titleEn}, ${v.subtitleFa}, ${v.subtitleEn},
              ${v.durationLabelFa}, ${v.durationLabelEn}, ${v.priceUsdMicros}, ${v.priceIrt},
              ${v.costUsdMicros}, ${v.priceStars}, ${v.deliveryType}, ${v.creditUsdMicros},
              ${v.manualStock}, ${v.maxQty}, ${v.sortOrder}, true
            ) ON CONFLICT ("id") DO NOTHING
          `);
        }
      }
    }

    // Seed tasks if empty
    const taskCountRes = await db.execute<{ cnt: number }>(sql`SELECT count(*)::int AS cnt FROM "vigas"."shop_tasks"`);
    if ((taskCountRes[0]?.cnt ?? 0) === 0) {
      for (const t of SHOP_SEED_TASKS) {
        await db.execute(sql`
          INSERT INTO "vigas"."shop_tasks" (
            "id", "kind", "title_fa", "title_en", "description_fa", "description_en",
            "target_url", "icon", "reward_irt", "reward_usd_micros", "repeatable_daily", "sort_order", "enabled"
          ) VALUES (
            ${t.id}, ${t.kind}, ${t.titleFa}, ${t.titleEn}, ${t.descriptionFa}, ${t.descriptionEn},
            ${t.targetUrl}, ${t.icon}, ${t.rewardIrt}, ${t.rewardUsdMicros}, ${t.repeatableDaily}, ${t.sortOrder}, true
          ) ON CONFLICT ("id") DO NOTHING
        `);
      }
    }

    ensuredShop = true;
  })().catch((err) => {
    ensureShopPromise = null;
    throw err;
  });
  return ensureShopPromise;
}

/** Pure in-memory catalog fallback used when `DATABASE_URL` is absent (build/preview mode). */
export function getPreviewShopCatalog(): ShopCatalogData {
  const settings = SHOP_DEFAULT_SETTINGS;
  const products: ShopProductView[] = SHOP_SEED_PRODUCTS.map((p) => {
    const variants: ShopVariantView[] = p.variants.map((v) => ({
      id: v.id,
      productSlug: p.slug,
      titleFa: v.titleFa,
      titleEn: v.titleEn,
      subtitleFa: v.subtitleFa,
      subtitleEn: v.subtitleEn,
      durationLabelFa: v.durationLabelFa,
      durationLabelEn: v.durationLabelEn,
      priceUsdMicros: v.priceUsdMicros,
      priceIrtManual: v.priceIrt,
      resolvedIrt: resolveVariantIrt(v.priceUsdMicros, v.priceIrt, settings.usdToIrtRate),
      costUsdMicros: v.costUsdMicros,
      profitMarginPct: 30,
      priceMode: 'fixed',
      supplierType: v.deliveryType === 'vigas_credit' ? 'vigas_api' : v.deliveryType === 'auto_stock' ? 'stock_pool' : 'manual',
      supplierProductId: '',
      requiresEmailActivation: p.requiresInput,
      priceStarsManual: v.priceStars,
      resolvedStars: resolveVariantStars(v.priceUsdMicros, v.priceStars, settings.starsPerUsd),
      deliveryType: v.deliveryType,
      creditUsdMicros: v.creditUsdMicros,
      availableStock: v.manualStock,
      maxQty: v.maxQty,
      sortOrder: v.sortOrder,
      enabled: true,
    }));
    const irts = variants.map((v) => v.resolvedIrt);
    const usds = variants.map((v) => v.priceUsdMicros);
    return {
      slug: p.slug,
      categorySlug: p.categorySlug,
      section: p.section,
      brand: p.brand,
      brandColor: p.brandColor,
      coverTheme: p.coverTheme,
      imageUrl: '',
      supplierType: p.slug === 'vigas-api' ? 'vigas_api' : 'manual',
      supplierProductId: '',
      profitMarginPct: 30,
      priceMode: 'fixed',
      deliverableTitleFa: p.slug === 'vigas-api' ? 'شارژ آنی اعتبار API + کلید اختصاصی sk-vg' : 'اطلاعات فعال‌سازی / لایسنس اورجینال',
      deliverableTitleEn: p.slug === 'vigas-api' ? 'Instant API credit + sk-vg key' : 'Original license / activation credentials',
      deliverableFormatSample: p.slug === 'vigas-api' ? 'sk-vg-v1-xxxxxxxxxxxx' : '',
      postPurchaseNoteFa: p.descriptionFa,
      postPurchaseNoteEn: p.descriptionEn,
      titleFa: p.titleFa,
      titleEn: p.titleEn,
      subtitleFa: p.subtitleFa,
      subtitleEn: p.subtitleEn,
      descriptionFa: p.descriptionFa,
      descriptionEn: p.descriptionEn,
      badgeFa: p.badgeFa,
      badgeEn: p.badgeEn,
      heroPills: p.heroPills,
      featuresFa: p.featuresFa,
      featuresEn: p.featuresEn,
      warrantyFa: p.warrantyFa,
      warrantyEn: p.warrantyEn,
      requiresInput: p.requiresInput,
      inputLabelFa: p.inputLabelFa,
      inputLabelEn: p.inputLabelEn,
      inputPlaceholder: p.inputPlaceholder,
      rating: p.rating,
      soldCount: p.soldCount,
      todaysPick: p.todaysPick,
      featured: p.featured,
      enabled: true,
      sortOrder: p.sortOrder,
      minIrt: Math.min(...irts),
      maxIrt: Math.max(...irts),
      minUsdMicros: Math.min(...usds),
      maxUsdMicros: Math.max(...usds),
      totalStock: variants.reduce((acc, v) => acc + v.availableStock, 0),
      variants,
    };
  });

  const categories: ShopCategoryView[] = SHOP_SEED_CATEGORIES.map((c) => ({
    ...c,
    enabled: true,
    productCount: products.filter((p) => p.categorySlug === c.slug).length,
  }));

  return { settings, categories, products };
}

export async function getShopSettings(db: Db): Promise<ShopSettingsData> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_settings" WHERE "id" = 'default' LIMIT 1`);
  const r = rows[0];
  if (!r) return SHOP_DEFAULT_SETTINGS;
  const envBot = (process.env.TELEGRAM_SHOP_BOT_USERNAME ?? process.env.TELEGRAM_BOT_USERNAME ?? '').trim().replace(/^@/, '');
  return {
    shopNameFa: String(r.shop_name_fa || SHOP_DEFAULT_SETTINGS.shopNameFa),
    shopNameEn: String(r.shop_name_en || SHOP_DEFAULT_SETTINGS.shopNameEn),
    botUsername: String(r.bot_username || envBot || SHOP_DEFAULT_SETTINGS.botUsername).replace(/^@/, ''),
    channelUsername: String(r.channel_username ?? '').replace(/^@/, ''),
    channelUrl: String(r.channel_url ?? ''),
    groupUsername: String(r.group_username ?? '').replace(/^@/, ''),
    groupUrl: String(r.group_url ?? ''),
    supportUsername: String(r.support_username ?? '').replace(/^@/, ''),
    requireJoinTg: Boolean(r.require_join_tg),
    requireJoinWeb: Boolean(r.require_join_web),
    usdToIrtRate: Number(r.usd_to_irt_rate) || 96_500,
    starsPerUsd: Number(r.stars_per_usd) || 55,
    maxBonusPct: Math.min(100, Math.max(0, Number(r.max_bonus_pct ?? 30))),
    referralPct: Math.min(50, Math.max(0, Number(r.referral_pct ?? 5))),
    dailyBonusCapIrt: Number(r.daily_bonus_cap_irt ?? 250_000),
    dailyBonusCapUsdMicros: Number(r.daily_bonus_cap_usd_micros ?? 3_000_000),
    cardNumber: String(r.card_number ?? ''),
    cardHolder: String(r.card_holder ?? ''),
    bankName: String(r.bank_name ?? ''),
    usdtTrc20Address: String(r.usdt_trc20_address ?? ''),
    tonAddress: String(r.ton_address ?? ''),
    hasOxapayKey: Boolean(String(r.oxapay_merchant_key_enc ?? '').trim() || (process.env.OXAPAY_MERCHANT_KEY ?? '').trim()),
    hasProdSellerKey: Boolean(String(r.prodseller_api_key_enc ?? '').trim() || (process.env.PRODSELLER_API_KEY ?? '').trim()),
    defaultProfitMarginPct: Math.max(0, Number(r.default_profit_margin_pct ?? 30)),
    lowBalanceAlertUsd: Math.max(0, Number(r.low_balance_alert_usd ?? 10)),
    promoBannerFa: String(r.promo_banner_fa ?? ''),
    promoBannerEn: String(r.promo_banner_en ?? ''),
    promoCode: String(r.promo_code ?? ''),
  };
}

export async function getDecryptedOxapayKey(db: Db): Promise<string | null> {
  const envKey = (process.env.OXAPAY_MERCHANT_KEY ?? '').trim();
  if (envKey) return envKey;
  await ensureShopTables(db);
  const rows = await db.execute<{ enc: string }>(
    sql`SELECT "oxapay_merchant_key_enc" AS enc FROM "vigas"."shop_settings" WHERE "id" = 'default' LIMIT 1`,
  );
  const enc = rows[0]?.enc?.trim();
  if (!enc) return null;
  return decryptUpstreamKey(enc);
}

export async function getDecryptedProdSellerKey(db?: Db | null): Promise<string | null> {
  if (db) {
    try {
      await ensureShopTables(db);
      const rows = await db.execute<{ enc: string }>(
        sql`SELECT "prodseller_api_key_enc" AS enc FROM "vigas"."shop_settings" WHERE "id" = 'default' LIMIT 1`,
      );
      const enc = rows[0]?.enc?.trim();
      if (enc) {
        const plain = decryptUpstreamKey(enc);
        if (plain?.trim()) return plain.trim();
      }
    } catch {
      // fall through to env var
    }
  }
  const envKey = (process.env.PRODSELLER_API_KEY ?? '').trim();
  return envKey || null;
}

export async function saveShopMedia(
  db: Db,
  input: { mimeType: string; dataBase64: string; filename?: string; sizeBytes?: number },
): Promise<{ id: string; url: string }> {
  await ensureShopTables(db);
  const id = randomId('med');
  const mime = input.mimeType.trim().slice(0, 64);
  const filename = (input.filename ?? '').trim().slice(0, 140);
  const sizeBytes = Math.max(0, Math.round(Number(input.sizeBytes ?? 0)));
  await db.execute(sql`
    INSERT INTO "vigas"."shop_media" ("id", "mime_type", "data_base64", "filename", "size_bytes")
    VALUES (${id}, ${mime}, ${input.dataBase64}, ${filename}, ${sizeBytes})
  `);
  return { id, url: `/api/shop/media/${id}` };
}

export async function getShopMedia(db: Db, id: string): Promise<ShopMediaRow | null> {
  await ensureShopTables(db);
  const clean = id.trim();
  if (!clean) return null;
  const rows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_media" WHERE "id" = ${clean} LIMIT 1`,
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: String(r.id),
    mimeType: String(r.mime_type),
    dataBase64: String(r.data_base64),
    filename: String(r.filename ?? ''),
    sizeBytes: Number(r.size_bytes ?? 0),
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function getShopCatalog(db: Db, opts: { includeDisabled?: boolean } = {}): Promise<ShopCatalogData> {
  await ensureShopTables(db);
  const settings = await getShopSettings(db);
  const includeDisabled = Boolean(opts.includeDisabled);

  const [catRows, prodRows, varRows, stockRows] = await Promise.all([
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_categories" ORDER BY "sort_order" ASC, "slug" ASC`),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_products" ORDER BY "sort_order" ASC, "slug" ASC`),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_variants" ORDER BY "sort_order" ASC, "id" ASC`),
    db.execute<{ variant_id: string; total_cnt: number; avail_cnt: number }>(sql`
      SELECT
        "variant_id",
        count(*)::int AS total_cnt,
        count(*) FILTER (WHERE "status" = 'available')::int AS avail_cnt
      FROM "vigas"."shop_stock_items"
      GROUP BY "variant_id"
    `),
  ]);

  const stockMap = new Map<string, { total: number; avail: number }>();
  for (const s of stockRows) {
    stockMap.set(s.variant_id, { total: Number(s.total_cnt), avail: Number(s.avail_cnt) });
  }

  const variantsByProduct = new Map<string, ShopVariantView[]>();
  for (const r of varRows) {
    const enabled = Boolean(r.enabled);
    if (!includeDisabled && !enabled) continue;
    const id = String(r.id);
    const productSlug = String(r.product_slug);
    const costUsdMicros = Number(r.cost_usd_micros ?? 0);
    const profitMarginPct = Math.max(0, Number(r.profit_margin_pct ?? settings.defaultProfitMarginPct ?? 30));
    const priceMode: ShopPriceMode = String(r.price_mode || 'margin_auto') === 'fixed' ? 'fixed' : 'margin_auto';
    const storedPriceUsdMicros = Number(r.price_usd_micros ?? 0);
    const priceUsdMicros =
      priceMode === 'margin_auto' && costUsdMicros > 0
        ? computeMarginPriceUsdMicros(costUsdMicros, profitMarginPct)
        : storedPriceUsdMicros;
    const priceIrtManual = r.price_irt === null || r.price_irt === undefined ? null : Number(r.price_irt);
    const priceStarsManual = r.price_stars === null || r.price_stars === undefined ? null : Number(r.price_stars);
    const deliveryType = String(r.delivery_type || 'manual') as ShopDeliveryType;
    const supplierType = String(r.supplier_type || (deliveryType === 'prodseller' ? 'prodseller' : deliveryType === 'vigas_credit' ? 'vigas_api' : deliveryType === 'auto_stock' ? 'stock_pool' : 'manual')) as ShopSupplierType;
    const manualStock = Math.max(0, Number(r.manual_stock ?? 0));
    const st = stockMap.get(id);
    const availableStock = deliveryType === 'auto_stock' && st && st.total > 0 ? st.avail : manualStock;

    const list = variantsByProduct.get(productSlug) ?? [];
    list.push({
      id,
      productSlug,
      titleFa: String(r.title_fa),
      titleEn: String(r.title_en),
      subtitleFa: String(r.subtitle_fa ?? ''),
      subtitleEn: String(r.subtitle_en ?? ''),
      durationLabelFa: String(r.duration_label_fa ?? ''),
      durationLabelEn: String(r.duration_label_en ?? ''),
      priceUsdMicros,
      priceIrtManual,
      resolvedIrt: resolveVariantIrt(priceUsdMicros, priceIrtManual, settings.usdToIrtRate),
      costUsdMicros,
      profitMarginPct,
      priceMode,
      supplierType,
      supplierProductId: String(r.supplier_product_id ?? ''),
      requiresEmailActivation: Boolean(r.requires_email_activation),
      priceStarsManual,
      resolvedStars: resolveVariantStars(priceUsdMicros, priceStarsManual, settings.starsPerUsd),
      deliveryType,
      creditUsdMicros: Number(r.credit_usd_micros ?? 0),
      availableStock,
      maxQty: Math.max(1, Number(r.max_qty ?? 10)),
      sortOrder: Number(r.sort_order ?? 100),
      enabled,
    });
    variantsByProduct.set(productSlug, list);
  }

  const products: ShopProductView[] = [];
  for (const p of prodRows) {
    const enabled = Boolean(p.enabled);
    if (!includeDisabled && !enabled) continue;
    const slug = String(p.slug);
    const variants = variantsByProduct.get(slug) ?? [];
    if (!includeDisabled && variants.length === 0) continue;
    const irts = variants.length ? variants.map((v) => v.resolvedIrt) : [0];
    const usds = variants.length ? variants.map((v) => v.priceUsdMicros) : [0];
    const supplierType = String(p.supplier_type || 'manual') as ShopSupplierType;
    const priceMode: ShopPriceMode = String(p.price_mode || 'margin_auto') === 'fixed' ? 'fixed' : 'margin_auto';

    products.push({
      slug,
      categorySlug: String(p.category_slug),
      section: String(p.section || 'services') as ShopSection,
      brand: String(p.brand),
      brandColor: String(p.brand_color || '#FF6A1A'),
      coverTheme: String(p.cover_theme || 'light') as ShopCoverTheme,
      imageUrl: String(p.image_url ?? ''),
      supplierType,
      supplierProductId: String(p.supplier_product_id ?? ''),
      profitMarginPct: Math.max(0, Number(p.profit_margin_pct ?? settings.defaultProfitMarginPct ?? 30)),
      priceMode,
      deliverableTitleFa: String(p.deliverable_title_fa ?? ''),
      deliverableTitleEn: String(p.deliverable_title_en ?? ''),
      deliverableFormatSample: String(p.deliverable_format_sample ?? ''),
      postPurchaseNoteFa: String(p.post_purchase_note_fa ?? ''),
      postPurchaseNoteEn: String(p.post_purchase_note_en ?? ''),
      titleFa: String(p.title_fa),
      titleEn: String(p.title_en),
      subtitleFa: String(p.subtitle_fa ?? ''),
      subtitleEn: String(p.subtitle_en ?? ''),
      descriptionFa: String(p.description_fa ?? ''),
      descriptionEn: String(p.description_en ?? ''),
      badgeFa: String(p.badge_fa ?? ''),
      badgeEn: String(p.badge_en ?? ''),
      heroPills: parseJsonArray(p.hero_pills),
      featuresFa: parseJsonArray(p.features_fa),
      featuresEn: parseJsonArray(p.features_en),
      warrantyFa: String(p.warranty_fa ?? ''),
      warrantyEn: String(p.warranty_en ?? ''),
      requiresInput: Boolean(p.requires_input) || variants.some((v) => v.requiresEmailActivation),
      inputLabelFa: String(p.input_label_fa ?? ''),
      inputLabelEn: String(p.input_label_en ?? ''),
      inputPlaceholder: String(p.input_placeholder ?? ''),
      rating: Number(p.rating ?? 5),
      soldCount: Number(p.sold_count ?? 0),
      todaysPick: Boolean(p.todays_pick),
      featured: Boolean(p.featured),
      enabled,
      sortOrder: Number(p.sort_order ?? 100),
      minIrt: Math.min(...irts),
      maxIrt: Math.max(...irts),
      minUsdMicros: Math.min(...usds),
      maxUsdMicros: Math.max(...usds),
      totalStock: variants.reduce((acc, v) => acc + v.availableStock, 0),
      variants,
    });
  }

  const categories: ShopCategoryView[] = [];
  for (const c of catRows) {
    const enabled = Boolean(c.enabled);
    if (!includeDisabled && !enabled) continue;
    const slug = String(c.slug);
    categories.push({
      slug,
      titleFa: String(c.title_fa),
      titleEn: String(c.title_en),
      icon: String(c.icon || 'spark'),
      section: String(c.section || 'services') as ShopSection,
      sortOrder: Number(c.sort_order ?? 100),
      enabled,
      productCount: products.filter((p) => p.categorySlug === slug && p.enabled).length,
    });
  }

  return { settings, categories, products };
}

export async function getShopUserSummary(db: Db, userId: string): Promise<ShopUserSummary | null> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT
      u.*,
      COALESCE(w."cash_irt", 0) AS cash_irt,
      COALESCE(w."bonus_irt", 0) AS bonus_irt,
      COALESCE(w."cash_usd_micros", 0) AS cash_usd_micros,
      COALESCE(w."bonus_usd_micros", 0) AS bonus_usd_micros,
      (SELECT count(*)::int FROM "vigas"."shop_users" r WHERE r."referred_by" = u."id") AS referral_count
    FROM "vigas"."shop_users" u
    LEFT JOIN "vigas"."shop_wallets" w ON w."user_id" = u."id"
    WHERE u."id" = ${userId}
    LIMIT 1
  `);
  const r = rows[0];
  if (!r) return null;
  const cashIrt = Number(r.cash_irt ?? 0);
  const bonusIrt = Number(r.bonus_irt ?? 0);
  const cashUsdMicros = Number(r.cash_usd_micros ?? 0);
  const bonusUsdMicros = Number(r.bonus_usd_micros ?? 0);
  return {
    id: String(r.id),
    tgId: r.tg_id ? String(r.tg_id) : null,
    tgUsername: r.tg_username ? String(r.tg_username) : null,
    firstName: String(r.first_name || 'کاربر'),
    lastName: r.last_name ? String(r.last_name) : null,
    photoUrl: r.photo_url ? String(r.photo_url) : null,
    edition: r.edition === 'en' ? 'en' : 'fa',
    email: r.email ? String(r.email) : null,
    vigasUserId: r.vigas_user_id ? String(r.vigas_user_id) : null,
    refCode: String(r.ref_code),
    referredBy: r.referred_by ? String(r.referred_by) : null,
    referralCount: Number(r.referral_count ?? 0),
    channelJoined: Boolean(r.channel_joined),
    groupJoined: Boolean(r.group_joined),
    streakDays: Number(r.streak_days ?? 0),
    lastCheckinDay: r.last_checkin_day ? String(r.last_checkin_day) : null,
    ordersCount: Number(r.orders_count ?? 0),
    isBanned: Boolean(r.is_banned),
    wallet: {
      cashIrt,
      bonusIrt,
      totalIrt: cashIrt + bonusIrt,
      cashUsdMicros,
      bonusUsdMicros,
      totalUsdMicros: cashUsdMicros + bonusUsdMicros,
    },
  };
}

export async function upsertShopUser(
  db: Db,
  input: {
    id?: string;
    tgId?: string | null;
    tgUsername?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    photoUrl?: string | null;
    languageCode?: string | null;
    preferredEdition?: ShopEdition | null;
    email?: string | null;
    vigasUserId?: string | null;
    refCodeFromLink?: string | null;
  },
): Promise<ShopUserSummary> {
  await ensureShopTables(db);
  const tgId = input.tgId?.trim() || null;
  const userId = tgId ? `tg_${tgId}` : (input.id?.trim() || (input.vigasUserId ? `vg_${input.vigasUserId}` : randomId('shp_usr')));
  const lang = (input.languageCode ?? 'fa').toLowerCase();
  const defaultEdition: ShopEdition = input.preferredEdition ?? (lang.startsWith('fa') ? 'fa' : 'en');

  // Resolve inviter if refCodeFromLink provided
  let inviterId: string | null = null;
  const cleanRef = input.refCodeFromLink?.trim().replace(/^ref_/i, '').toUpperCase();
  if (cleanRef) {
    const invRows = await db.execute<{ id: string }>(
      sql`SELECT "id" FROM "vigas"."shop_users" WHERE upper("ref_code") = ${cleanRef} LIMIT 1`,
    );
    if (invRows[0] && invRows[0].id !== userId) {
      inviterId = invRows[0].id;
    }
  }

  const refCode = makeRefCode(tgId ?? userId);
  const firstName = (input.firstName?.trim() || (defaultEdition === 'fa' ? 'کاربر ویگاس' : 'Vigas Member')).slice(0, 80);

  await db.execute(sql`
    INSERT INTO "vigas"."shop_users" (
      "id", "tg_id", "tg_username", "first_name", "last_name", "photo_url",
      "language_code", "edition", "email", "vigas_user_id", "ref_code", "referred_by"
    ) VALUES (
      ${userId}, ${tgId}, ${input.tgUsername ?? null}, ${firstName}, ${input.lastName ?? null}, ${input.photoUrl ?? null},
      ${lang}, ${defaultEdition}, ${input.email ?? null}, ${input.vigasUserId ?? null}, ${refCode}, ${inviterId}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "tg_username" = COALESCE(EXCLUDED."tg_username", "vigas"."shop_users"."tg_username"),
      "first_name" = COALESCE(NULLIF(EXCLUDED."first_name", ''), "vigas"."shop_users"."first_name"),
      "last_name" = COALESCE(EXCLUDED."last_name", "vigas"."shop_users"."last_name"),
      "photo_url" = COALESCE(EXCLUDED."photo_url", "vigas"."shop_users"."photo_url"),
      "email" = COALESCE(EXCLUDED."email", "vigas"."shop_users"."email"),
      "vigas_user_id" = COALESCE(EXCLUDED."vigas_user_id", "vigas"."shop_users"."vigas_user_id"),
      "referred_by" = COALESCE("vigas"."shop_users"."referred_by", EXCLUDED."referred_by"),
      "updated_at" = now()
  `);

  await db.execute(sql`
    INSERT INTO "vigas"."shop_wallets" ("user_id")
    VALUES (${userId})
    ON CONFLICT ("user_id") DO NOTHING
  `);

  const summary = await getShopUserSummary(db, userId);
  if (!summary) throw new Error('Could not load shop user.');
  return summary;
}

export async function updateShopUserEdition(db: Db, userId: string, edition: ShopEdition): Promise<ShopUserSummary | null> {
  await ensureShopTables(db);
  const clean: ShopEdition = edition === 'en' ? 'en' : 'fa';
  await db.execute(sql`UPDATE "vigas"."shop_users" SET "edition" = ${clean}, "updated_at" = now() WHERE "id" = ${userId}`);
  return getShopUserSummary(db, userId);
}

export async function updateShopUserGateStatus(
  db: Db,
  userId: string,
  status: { channelJoined: boolean; groupJoined: boolean },
): Promise<void> {
  await ensureShopTables(db);
  const both = status.channelJoined && status.groupJoined;
  await db.execute(sql`
    UPDATE "vigas"."shop_users"
    SET
      "channel_joined" = ${status.channelJoined},
      "group_joined" = ${status.groupJoined},
      "gate_verified_at" = CASE WHEN ${both} THEN now() ELSE "gate_verified_at" END,
      "updated_at" = now()
    WHERE "id" = ${userId}
  `);
}

export async function listShopUserWalletTx(db: Db, userId: string, limit = 40): Promise<ShopWalletTxView[]> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT * FROM "vigas"."shop_wallet_tx"
    WHERE "user_id" = ${userId}
    ORDER BY "created_at" DESC
    LIMIT ${Math.min(100, Math.max(1, limit))}
  `);
  return rows.map((r) => ({
    id: String(r.id),
    currency: r.currency === 'usd' ? 'usd' : 'irt',
    bucket: r.bucket === 'bonus' ? 'bonus' : 'cash',
    kind: String(r.kind),
    amount: Number(r.amount),
    titleFa: String(r.title_fa),
    titleEn: String(r.title_en),
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function listShopTasksForUser(db: Db, userId: string | null): Promise<ShopTaskView[]> {
  await ensureShopTables(db);
  const taskRows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_tasks" WHERE "enabled" = true ORDER BY "sort_order" ASC, "id" ASC`,
  );
  const today = utcDayKey();
  const claimedSet = new Set<string>();
  let ordersCount = 0;

  if (userId) {
    const [claimRows, userRows] = await Promise.all([
      db.execute<{ task_id: string; claim_key: string }>(
        sql`SELECT "task_id", "claim_key" FROM "vigas"."shop_task_claims" WHERE "user_id" = ${userId}`,
      ),
      db.execute<{ orders_count: number }>(
        sql`SELECT "orders_count" FROM "vigas"."shop_users" WHERE "id" = ${userId} LIMIT 1`,
      ),
    ]);
    for (const c of claimRows) {
      claimedSet.add(`${c.task_id}:${c.claim_key}`);
    }
    ordersCount = Number(userRows[0]?.orders_count ?? 0);
  }

  return taskRows.map((t) => {
    const id = String(t.id);
    const kind = String(t.kind);
    const repeatableDaily = Boolean(t.repeatable_daily);
    const key = repeatableDaily ? today : 'once';
    const claimed = claimedSet.has(`${id}:${key}`);
    const canClaim = !claimed && (kind !== 'first_purchase' || ordersCount > 0);
    const prizeTypeRaw = String(t.prize_type || 'cash');
    const prizeType =
      prizeTypeRaw === 'product' || prizeTypeRaw === 'discount' || prizeTypeRaw === 'none'
        ? prizeTypeRaw
        : 'cash';
    let prizePayload: Record<string, unknown> | null = null;
    if (t.prize_payload) {
      try {
        prizePayload = (typeof t.prize_payload === 'string' ? JSON.parse(t.prize_payload) : t.prize_payload) as Record<string, unknown>;
      } catch {
        prizePayload = null;
      }
    }
    return {
      id,
      kind,
      titleFa: String(t.title_fa),
      titleEn: String(t.title_en),
      descriptionFa: String(t.description_fa ?? ''),
      descriptionEn: String(t.description_en ?? ''),
      targetUrl: String(t.target_url ?? ''),
      icon: String(t.icon || 'spark'),
      imageUrl: String(t.image_url ?? ''),
      handle: String(t.handle ?? ''),
      color: String(t.color || '#ff5b1f'),
      needsEmail: Boolean(t.needs_email),
      instant: Boolean(t.instant),
      prizeType,
      prizePayload,
      rewardIrt: Number(t.reward_irt ?? 0),
      rewardUsdMicros: Number(t.reward_usd_micros ?? 0),
      repeatableDaily,
      claimed,
      canClaim,
      sortOrder: Number(t.sort_order ?? 100),
      enabled: Boolean(t.enabled),
    };
  });
}

export async function claimShopTask(
  db: Db,
  input: { userId: string; taskId: string },
): Promise<{ awardedAmount: number; currency: ShopCurrency; streakDays: number; user: ShopUserSummary }> {
  await ensureShopTables(db);
  const settings = await getShopSettings(db);
  const user = await getShopUserSummary(db, input.userId);
  if (!user) throw new AdminInputError('کاربر یافت نشد.');
  if (user.isBanned) throw new AdminInputError('حساب کاربری شما مسدود شده است.');

  const taskRows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_tasks" WHERE "id" = ${input.taskId} AND "enabled" = true LIMIT 1`,
  );
  const task = taskRows[0];
  if (!task) throw new AdminInputError('این تسک فعال نیست.');

  const kind = String(task.kind);
  if (kind === 'first_purchase' && user.ordersCount < 1) {
    throw new AdminInputError(
      user.edition === 'fa' ? 'ابتدا اولین خرید خود را تکمیل کنید تا این پاداش فعال شود.' : 'Complete your first order to unlock this bonus.',
    );
  }
  if (kind === 'join_channel' && settings.requireJoinTg && !user.channelJoined) {
    throw new AdminInputError(user.edition === 'fa' ? 'ابتدا عضو کانال تلگرام شوید.' : 'Please join the Telegram channel first.');
  }
  if (kind === 'join_group' && settings.requireJoinTg && !user.groupJoined) {
    throw new AdminInputError(user.edition === 'fa' ? 'ابتدا عضو گروه تلگرام شوید.' : 'Please join the Telegram group first.');
  }

  const today = utcDayKey();
  const repeatableDaily = Boolean(task.repeatable_daily);
  const claimKey = repeatableDaily ? today : 'once';
  const currency: ShopCurrency = user.edition === 'en' ? 'usd' : 'irt';

  // Enforce daily bonus cap per user
  const capRes = await db.execute<{ total: number }>(sql`
    SELECT COALESCE(sum("reward_amount"), 0)::bigint AS total
    FROM "vigas"."shop_task_claims"
    WHERE "user_id" = ${user.id} AND "currency" = ${currency} AND "created_at" >= CURRENT_DATE
  `);
  const earnedToday = Number(capRes[0]?.total ?? 0);
  const cap = currency === 'irt' ? settings.dailyBonusCapIrt : settings.dailyBonusCapUsdMicros;
  if (earnedToday >= cap) {
    throw new AdminInputError(
      user.edition === 'fa' ? 'به سقف دریافت پاداش روزانه رسیده‌اید. فردا دوباره سر بزنید!' : 'Daily bonus cap reached — come back tomorrow!',
    );
  }

  let nextStreak = user.streakDays;
  let multiplier = 1;
  if (kind === 'daily_checkin') {
    const yesterday = utcDayKey(new Date(Date.now() - 86_400_000));
    nextStreak = user.lastCheckinDay === yesterday ? user.streakDays + 1 : 1;
    if (nextStreak > 0 && nextStreak % 7 === 0) multiplier = 2;
  }

  const baseReward = currency === 'irt' ? Number(task.reward_irt) : Number(task.reward_usd_micros);
  const rewardAmount = Math.min(baseReward * multiplier, Math.max(0, cap - earnedToday));
  const claimId = randomId('clm');
  const txRef = `task:${user.id}:${input.taskId}:${claimKey}`;

  await db.transaction(async (tx) => {
    const inserted = await tx.execute<{ id: string }>(sql`
      INSERT INTO "vigas"."shop_task_claims" ("id", "user_id", "task_id", "claim_key", "currency", "reward_amount")
      VALUES (${claimId}, ${user.id}, ${input.taskId}, ${claimKey}, ${currency}, ${rewardAmount})
      ON CONFLICT ("user_id", "task_id", "claim_key") DO NOTHING
      RETURNING "id"
    `);
    if (inserted.length === 0) {
      throw new AdminInputError(user.edition === 'fa' ? 'پاداش این تسک قبلاً دریافت شده است.' : 'Task reward already claimed.');
    }

    if (kind === 'daily_checkin') {
      await tx.execute(sql`
        UPDATE "vigas"."shop_users"
        SET "streak_days" = ${nextStreak}, "last_checkin_day" = ${today}, "updated_at" = now()
        WHERE "id" = ${user.id}
      `);
    }

    if (currency === 'irt') {
      await tx.execute(sql`
        UPDATE "vigas"."shop_wallets"
        SET "bonus_irt" = "bonus_irt" + ${rewardAmount}, "updated_at" = now()
        WHERE "user_id" = ${user.id}
      `);
    } else {
      await tx.execute(sql`
        UPDATE "vigas"."shop_wallets"
        SET "bonus_usd_micros" = "bonus_usd_micros" + ${rewardAmount}, "updated_at" = now()
        WHERE "user_id" = ${user.id}
      `);
    }

    await tx.execute(sql`
      INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
      VALUES (
        ${randomId('wtx')}, ${user.id}, ${currency}, 'bonus', 'task_reward', ${rewardAmount},
        ${`پاداش تسک: ${String(task.title_fa)}`}, ${`Task reward: ${String(task.title_en)}`}, ${txRef}
      )
      ON CONFLICT ("reference") DO NOTHING
    `);
  });

  const updated = await getShopUserSummary(db, user.id);
  return {
    awardedAmount: rewardAmount,
    currency,
    streakDays: nextStreak,
    user: updated ?? user,
  };
}

export async function validateShopCoupon(
  db: Db,
  input: { code: string; userId: string | null; currency: ShopCurrency; subtotal: number },
): Promise<{ code: string; discount: number; labelFa: string; labelEn: string }> {
  await ensureShopTables(db);
  const clean = input.code.trim().toUpperCase();
  if (!clean) throw new AdminInputError('کد تخفیف وارد نشده است.');

  const rows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_coupons" WHERE upper("code") = ${clean} AND "enabled" = true LIMIT 1`,
  );
  const c = rows[0];
  if (!c) throw new AdminInputError('کد تخفیف معتبر نیست یا منقضی شده است.');

  if (c.expires_at && new Date(String(c.expires_at)).getTime() < Date.now()) {
    throw new AdminInputError('مهلت استفاده از این کد تخفیف به پایان رسیده است.');
  }
  if (c.max_uses !== null && c.max_uses !== undefined && Number(c.used_count) >= Number(c.max_uses)) {
    throw new AdminInputError('ظرفیت استفاده از این کد تخفیف تکمیل شده است.');
  }

  const minReq = input.currency === 'irt' ? Number(c.min_order_irt ?? 0) : Number(c.min_order_usd_micros ?? 0);
  if (input.subtotal < minReq) {
    throw new AdminInputError('مبلغ سفارش کمتر از حداقل مجاز این کد تخفیف است.');
  }

  if (Boolean(c.first_order_only) && input.userId) {
    const uRows = await db.execute<{ orders_count: number }>(
      sql`SELECT "orders_count" FROM "vigas"."shop_users" WHERE "id" = ${input.userId} LIMIT 1`,
    );
    if (Number(uRows[0]?.orders_count ?? 0) > 0) {
      throw new AdminInputError('این کد تخفیف ویژه اولین خرید در فروشگاه است.');
    }
  }

  let discount = 0;
  if (String(c.kind) === 'percent') {
    const pct = Math.min(90, Math.max(1, Number(c.percent_off ?? 10)));
    discount = input.currency === 'irt' ? roundIrt((input.subtotal * pct) / 100) : Math.round((input.subtotal * pct) / 100);
    return {
      code: String(c.code),
      discount: Math.min(discount, input.subtotal),
      labelFa: `${pct}٪ تخفیف (${String(c.code)})`,
      labelEn: `${pct}% OFF (${String(c.code)})`,
    };
  }

  const fixed = input.currency === 'irt' ? Number(c.amount_irt ?? 0) : Number(c.amount_usd_micros ?? 0);
  discount = Math.min(fixed, input.subtotal);
  return {
    code: String(c.code),
    discount,
    labelFa: `کد تخفیف ${String(c.code)}`,
    labelEn: `Promo ${String(c.code)}`,
  };
}

export async function quoteShopOrder(
  db: Db,
  input: {
    userId: string | null;
    variantId: string;
    qty: number;
    edition: ShopEdition;
    couponCode?: string | null;
    useBonus?: boolean;
    useWalletCash?: boolean;
  },
): Promise<{ quote: ShopOrderQuote; product: ShopProductView; variant: ShopVariantView; settings: ShopSettingsData }> {
  const catalog = await getShopCatalog(db);
  let foundProduct: ShopProductView | null = null;
  let foundVariant: ShopVariantView | null = null;
  for (const p of catalog.products) {
    const v = p.variants.find((item) => item.id === input.variantId);
    if (v) {
      foundProduct = p;
      foundVariant = v;
      break;
    }
  }
  if (!foundProduct || !foundVariant) {
    throw new AdminInputError('محصول یا پلن انتخاب‌شده یافت نشد.');
  }

  const qty = Math.max(1, Math.min(foundVariant.maxQty, Math.floor(Number(input.qty) || 1)));
  if (foundVariant.availableStock < qty) {
    throw new AdminInputError('موجودی انبار برای تعداد انتخاب‌شده کافی نیست.');
  }

  const edition: ShopEdition = input.edition === 'en' ? 'en' : 'fa';
  const currency: ShopCurrency = edition === 'en' ? 'usd' : 'irt';
  const unitPrice = currency === 'irt' ? foundVariant.resolvedIrt : foundVariant.priceUsdMicros;
  const subtotal = unitPrice * qty;

  let couponCode: string | null = null;
  let couponDiscount = 0;
  if (input.couponCode?.trim()) {
    const validated = await validateShopCoupon(db, {
      code: input.couponCode,
      userId: input.userId,
      currency,
      subtotal,
    });
    couponCode = validated.code;
    couponDiscount = validated.discount;
  }

  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  let bonusUsed = 0;
  let walletCashUsed = 0;

  if (input.userId) {
    const user = await getShopUserSummary(db, input.userId);
    if (user) {
      const availBonus = currency === 'irt' ? user.wallet.bonusIrt : user.wallet.bonusUsdMicros;
      const availCash = currency === 'irt' ? user.wallet.cashIrt : user.wallet.cashUsdMicros;
      if (input.useBonus !== false && availBonus > 0 && catalog.settings.maxBonusPct > 0) {
        const maxBonus = Math.floor((afterCoupon * catalog.settings.maxBonusPct) / 100);
        bonusUsed = Math.min(availBonus, maxBonus);
      }
      const afterBonus = Math.max(0, afterCoupon - bonusUsed);
      if (input.useWalletCash && availCash > 0) {
        walletCashUsed = Math.min(availCash, afterBonus);
      }
    }
  }

  const payableAmount = Math.max(0, afterCoupon - bonusUsed - walletCashUsed);
  const payableUsdMicros =
    currency === 'usd'
      ? payableAmount
      : Math.round((payableAmount / Math.max(1, catalog.settings.usdToIrtRate)) * 1_000_000);
  const payableIrt =
    currency === 'irt'
      ? payableAmount
      : resolveVariantIrt(payableAmount, null, catalog.settings.usdToIrtRate);
  const payableStars =
    payableUsdMicros > 0 ? resolveVariantStars(payableUsdMicros, null, catalog.settings.starsPerUsd) : 0;

  return {
    quote: {
      edition,
      currency,
      qty,
      unitPrice,
      subtotal,
      couponCode,
      couponDiscount,
      bonusUsed,
      walletCashUsed,
      payableAmount,
      payableIrt,
      payableUsdMicros,
      payableStars,
    },
    product: foundProduct,
    variant: foundVariant,
    settings: catalog.settings,
  };
}

function mapOrderRow(r: Record<string, unknown>): ShopOrderView {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    ...(r.user_display ? { userDisplay: String(r.user_display) } : {}),
    ...(r.tg_id !== undefined ? { tgId: r.tg_id ? String(r.tg_id) : null } : {}),
    edition: r.edition === 'en' ? 'en' : 'fa',
    currency: r.currency === 'usd' ? 'usd' : 'irt',
    kind: r.kind === 'wallet_topup' ? 'wallet_topup' : 'product',
    productSlug: r.product_slug ? String(r.product_slug) : null,
    variantId: r.variant_id ? String(r.variant_id) : null,
    titleFa: String(r.title_fa),
    titleEn: String(r.title_en),
    qty: Number(r.qty ?? 1),
    customerInput: String(r.customer_input ?? ''),
    unitPrice: Number(r.unit_price ?? 0),
    subtotal: Number(r.subtotal ?? 0),
    couponCode: r.coupon_code ? String(r.coupon_code) : null,
    couponDiscount: Number(r.coupon_discount ?? 0),
    bonusUsed: Number(r.bonus_used ?? 0),
    walletCashUsed: Number(r.wallet_cash_used ?? 0),
    payableAmount: Number(r.payable_amount ?? 0),
    payableUsdMicros: Number(r.payable_usd_micros ?? 0),
    payableIrt: Number(r.payable_irt ?? 0),
    payableStars: Number(r.payable_stars ?? 0),
    paymentMethod: String(r.payment_method || 'wallet') as ShopPaymentMethod,
    paymentRef: r.payment_ref ? String(r.payment_ref) : null,
    checkoutUrl: r.checkout_url ? String(r.checkout_url) : null,
    cardLast4: r.card_last4 ? String(r.card_last4) : null,
    status: String(r.status || 'awaiting_payment') as ShopOrderStatus,
    deliveryType: String(r.delivery_type || 'manual') as ShopDeliveryType,
    deliveryPayload: r.delivery_payload ? String(r.delivery_payload) : null,
    supplierType: r.supplier_type ? String(r.supplier_type) : null,
    supplierOrderId: r.supplier_order_id ? String(r.supplier_order_id) : null,
    supplierStatus: r.supplier_status ? String(r.supplier_status) : null,
    supplierError: r.supplier_error ? String(r.supplier_error) : null,
    activationInstructions: r.activation_instructions ? String(r.activation_instructions) : null,
    postPurchaseNote: r.post_purchase_note ? String(r.post_purchase_note) : null,
    adminNote: r.admin_note ? String(r.admin_note) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

export async function getShopVariantSupplierInfo(
  db: Db,
  variantId: string,
): Promise<{
  variantId: string;
  productSlug: string;
  supplierType: ShopSupplierType;
  supplierProductId: string;
  requiresEmailActivation: boolean;
  postPurchaseNoteFa: string;
  postPurchaseNoteEn: string;
} | null> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT
      v."id" AS variant_id,
      v."product_slug",
      COALESCE(NULLIF(v."supplier_type", ''), p."supplier_type", 'manual') AS supplier_type,
      COALESCE(NULLIF(v."supplier_product_id", ''), p."supplier_product_id", '') AS supplier_product_id,
      (v."requires_email_activation" OR p."requires_input") AS requires_email_activation,
      p."post_purchase_note_fa",
      p."post_purchase_note_en"
    FROM "vigas"."shop_variants" v
    LEFT JOIN "vigas"."shop_products" p ON p."slug" = v."product_slug"
    WHERE v."id" = ${variantId}
    LIMIT 1
  `);
  const r = rows[0];
  if (!r) return null;
  return {
    variantId: String(r.variant_id),
    productSlug: String(r.product_slug ?? ''),
    supplierType: String(r.supplier_type || 'manual') as ShopSupplierType,
    supplierProductId: String(r.supplier_product_id ?? ''),
    requiresEmailActivation: Boolean(r.requires_email_activation),
    postPurchaseNoteFa: String(r.post_purchase_note_fa ?? ''),
    postPurchaseNoteEn: String(r.post_purchase_note_en ?? ''),
  };
}

export async function setShopOrderSupplierResult(
  db: Db,
  orderId: string,
  patch: {
    supplierType?: string | null;
    supplierOrderId?: string | null;
    supplierStatus?: string | null;
    supplierError?: string | null;
    activationInstructions?: string | null;
    deliveryPayload?: string | null;
    postPurchaseNote?: string | null;
    status?: ShopOrderStatus;
    adminNote?: string | null;
  },
): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  await db.execute(sql`
    UPDATE "vigas"."shop_orders"
    SET
      "supplier_type" = COALESCE(${patch.supplierType ?? null}, "supplier_type"),
      "supplier_order_id" = COALESCE(${patch.supplierOrderId ?? null}, "supplier_order_id"),
      "supplier_status" = COALESCE(${patch.supplierStatus ?? null}, "supplier_status"),
      "supplier_error" = ${patch.supplierError === undefined ? sql`"supplier_error"` : patch.supplierError},
      "activation_instructions" = COALESCE(${patch.activationInstructions ?? null}, "activation_instructions"),
      "delivery_payload" = COALESCE(${patch.deliveryPayload ?? null}, "delivery_payload"),
      "post_purchase_note" = COALESCE(${patch.postPurchaseNote ?? null}, "post_purchase_note"),
      "status" = COALESCE(${patch.status ?? null}, "status"),
      "admin_note" = COALESCE(${patch.adminNote ?? null}, "admin_note"),
      "updated_at" = now()
    WHERE "id" = ${orderId}
  `);
  return getShopOrderById(db, orderId);
}

export async function listPendingSupplierOrders(db: Db, limit = 40): Promise<ShopOrderView[]> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT o.*, u."tg_id"
    FROM "vigas"."shop_orders" o
    LEFT JOIN "vigas"."shop_users" u ON u."id" = o."user_id"
    WHERE o."supplier_type" = 'prodseller'
      AND o."status" = 'paid'
      AND o."supplier_order_id" IS NOT NULL
      AND o."supplier_order_id" <> ''
    ORDER BY o."updated_at" ASC
    LIMIT ${Math.min(100, Math.max(1, limit))}
  `);
  return rows.map(mapOrderRow);
}

export async function getShopOrderById(db: Db, orderId: string): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT o.*, u."tg_id"
    FROM "vigas"."shop_orders" o
    LEFT JOIN "vigas"."shop_users" u ON u."id" = o."user_id"
    WHERE o."id" = ${orderId}
    LIMIT 1
  `);
  return rows[0] ? mapOrderRow(rows[0]) : null;
}

export async function getShopOrderByPaymentRef(db: Db, paymentRef: string): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  const clean = paymentRef.trim();
  if (!clean) return null;
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT o.*, u."tg_id"
    FROM "vigas"."shop_orders" o
    LEFT JOIN "vigas"."shop_users" u ON u."id" = o."user_id"
    WHERE o."payment_ref" = ${clean} OR o."id" = ${clean.replace(/^shop_/, '')}
    LIMIT 1
  `);
  return rows[0] ? mapOrderRow(rows[0]) : null;
}

export async function listShopOrdersForUser(db: Db, userId: string, limit = 40): Promise<ShopOrderView[]> {
  await ensureShopTables(db);
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT * FROM "vigas"."shop_orders"
    WHERE "user_id" = ${userId}
    ORDER BY "created_at" DESC
    LIMIT ${Math.min(100, Math.max(1, limit))}
  `);
  return rows.map(mapOrderRow);
}

export async function createShopOrder(
  db: Db,
  input: {
    userId: string;
    variantId: string;
    qty: number;
    edition: ShopEdition;
    paymentMethod: ShopPaymentMethod;
    customerInput?: string;
    couponCode?: string | null;
    useBonus?: boolean;
    useWalletCash?: boolean;
  },
): Promise<ShopOrderView> {
  const user = await getShopUserSummary(db, input.userId);
  if (!user) throw new AdminInputError('کاربر یافت نشد.');
  if (user.isBanned) throw new AdminInputError('حساب کاربری مسدود است.');

  const { quote, product, variant } = await quoteShopOrder(db, {
    userId: input.userId,
    variantId: input.variantId,
    qty: input.qty,
    edition: input.edition,
    couponCode: input.couponCode,
    useBonus: input.useBonus,
    useWalletCash: input.paymentMethod === 'wallet' ? true : input.useWalletCash,
  });

  const cleanCustomerInput = (input.customerInput ?? '').trim().slice(0, 300);
  if ((product.requiresInput || variant.requiresEmailActivation) && !cleanCustomerInput) {
    throw new AdminInputError(
      quote.edition === 'fa'
        ? `لطفاً «${product.inputLabelFa || 'ایمیل اکانت مقصد'}» را وارد کنید.`
        : `Please fill in "${product.inputLabelEn || 'target account email'}".`,
    );
  }

  if (input.paymentMethod === 'wallet' && quote.payableAmount > 0) {
    throw new AdminInputError(
      quote.edition === 'fa'
        ? 'موجودی کیف‌پول برای پرداخت کامل این سفارش کافی نیست. لطفاً کیف‌پول را شارژ کنید یا روش پرداخت دیگری انتخاب نمایید.'
        : 'Insufficient wallet balance. Please top up your wallet or pick another payment method.',
    );
  }

  const orderId = makeOrderCode();
  const effectiveMethod: ShopPaymentMethod = quote.payableAmount === 0 ? 'wallet' : input.paymentMethod;
  const titleFa = `${product.titleFa} — ${variant.titleFa}`;
  const titleEn = `${product.titleEn} — ${variant.titleEn}`;
  const cogsUsdMicros = variant.costUsdMicros * quote.qty;
  const resolvedSupplierType = variant.supplierType || product.supplierType || 'manual';
  const postPurchaseNote =
    quote.edition === 'fa'
      ? product.postPurchaseNoteFa || product.postPurchaseNoteEn || null
      : product.postPurchaseNoteEn || product.postPurchaseNoteFa || null;

  await db.transaction(async (tx) => {
    // Lock wallet row and deduct bonus / cash atomically
    if (quote.bonusUsed > 0 || quote.walletCashUsed > 0) {
      const wRows = await tx.execute<Record<string, unknown>>(
        sql`SELECT * FROM "vigas"."shop_wallets" WHERE "user_id" = ${user.id} FOR UPDATE`,
      );
      const w = wRows[0];
      if (!w) throw new AdminInputError('کیف‌پول یافت نشد.');
      const curBonus = quote.currency === 'irt' ? Number(w.bonus_irt) : Number(w.bonus_usd_micros);
      const curCash = quote.currency === 'irt' ? Number(w.cash_irt) : Number(w.cash_usd_micros);
      if (curBonus < quote.bonusUsed || curCash < quote.walletCashUsed) {
        throw new AdminInputError('موجودی کیف‌پول تغییر کرده است؛ دوباره تلاش کنید.');
      }

      if (quote.bonusUsed > 0) {
        if (quote.currency === 'irt') {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_irt" = "bonus_irt" - ${quote.bonusUsed}, "updated_at" = now() WHERE "user_id" = ${user.id}`);
        } else {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_usd_micros" = "bonus_usd_micros" - ${quote.bonusUsed}, "updated_at" = now() WHERE "user_id" = ${user.id}`);
        }
        await tx.execute(sql`
          INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
          VALUES (${randomId('wtx')}, ${user.id}, ${quote.currency}, 'bonus', 'spend', ${-quote.bonusUsed}, ${`کسر پاداش برای سفارش ${orderId}`}, ${`Bonus applied to ${orderId}`}, ${`ord_bonus:${orderId}`})
        `);
      }

      if (quote.walletCashUsed > 0) {
        if (quote.currency === 'irt') {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_irt" = "cash_irt" - ${quote.walletCashUsed}, "updated_at" = now() WHERE "user_id" = ${user.id}`);
        } else {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_usd_micros" = "cash_usd_micros" - ${quote.walletCashUsed}, "updated_at" = now() WHERE "user_id" = ${user.id}`);
        }
        await tx.execute(sql`
          INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
          VALUES (${randomId('wtx')}, ${user.id}, ${quote.currency}, 'cash', 'spend', ${-quote.walletCashUsed}, ${`خرید سفارش ${orderId}`}, ${`Order payment ${orderId}`}, ${`ord_cash:${orderId}`})
        `);
      }
    }

    if (quote.couponCode) {
      await tx.execute(sql`UPDATE "vigas"."shop_coupons" SET "used_count" = "used_count" + 1 WHERE "code" = ${quote.couponCode}`);
    }

    await tx.execute(sql`
      INSERT INTO "vigas"."shop_orders" (
        "id", "user_id", "edition", "currency", "kind", "product_slug", "variant_id",
        "title_fa", "title_en", "qty", "customer_input", "unit_price", "subtotal",
        "coupon_code", "coupon_discount", "bonus_used", "wallet_cash_used",
        "payable_amount", "payable_usd_micros", "payable_irt", "payable_stars",
        "cogs_usd_micros", "payment_method", "status", "delivery_type",
        "supplier_type", "post_purchase_note"
      ) VALUES (
        ${orderId}, ${user.id}, ${quote.edition}, ${quote.currency}, 'product', ${product.slug}, ${variant.id},
        ${titleFa}, ${titleEn}, ${quote.qty}, ${cleanCustomerInput}, ${quote.unitPrice}, ${quote.subtotal},
        ${quote.couponCode}, ${quote.couponDiscount}, ${quote.bonusUsed}, ${quote.walletCashUsed},
        ${quote.payableAmount}, ${quote.payableUsdMicros}, ${quote.payableIrt}, ${quote.payableStars},
        ${cogsUsdMicros}, ${effectiveMethod}, 'awaiting_payment', ${variant.deliveryType},
        ${resolvedSupplierType}, ${postPurchaseNote}
      )
    `);
  });

  if (quote.payableAmount === 0) {
    const fulfilled = await fulfillPaidShopOrder(db, orderId, { paymentRef: `wallet:${orderId}` });
    if (fulfilled) return fulfilled;
  }

  const created = await getShopOrderById(db, orderId);
  if (!created) throw new Error('Order creation failed.');
  return created;
}

export async function createShopWalletTopupOrder(
  db: Db,
  input: {
    userId: string;
    edition: ShopEdition;
    amount: number; // IRT when edition='fa', USD micros when edition='en'
    paymentMethod: Exclude<ShopPaymentMethod, 'wallet'>;
  },
): Promise<ShopOrderView> {
  await ensureShopTables(db);
  const settings = await getShopSettings(db);
  const user = await getShopUserSummary(db, input.userId);
  if (!user) throw new AdminInputError('کاربر یافت نشد.');

  const edition: ShopEdition = input.edition === 'en' ? 'en' : 'fa';
  const currency: ShopCurrency = edition === 'en' ? 'usd' : 'irt';
  const amount = Math.floor(Number(input.amount) || 0);

  if (currency === 'irt' && (amount < 50_000 || amount > 100_000_000)) {
    throw new AdminInputError('مبلغ شارژ کیف‌پول باید بین ۵۰٬۰۰۰ تا ۱۰۰٬۰۰۰٬۰۰۰ تومان باشد.');
  }
  if (currency === 'usd' && (amount < 1_000_000 || amount > 2_000_000_000)) {
    throw new AdminInputError('Top-up amount must be between $1 and $2,000.');
  }

  const payableIrt = currency === 'irt' ? amount : resolveVariantIrt(amount, null, settings.usdToIrtRate);
  const payableUsdMicros =
    currency === 'usd' ? amount : Math.max(1_000_000, Math.round((amount / Math.max(1, settings.usdToIrtRate)) * 1_000_000));
  const payableStars = resolveVariantStars(payableUsdMicros, null, settings.starsPerUsd);
  const orderId = makeOrderCode();

  const labelAmountFa = currency === 'irt' ? `${amount.toLocaleString('fa-IR')} تومان` : `$${(amount / 1_000_000).toFixed(2)}`;
  const labelAmountEn = currency === 'usd' ? `$${(amount / 1_000_000).toFixed(2)}` : `${amount.toLocaleString('en-US')} IRT`;

  await db.execute(sql`
    INSERT INTO "vigas"."shop_orders" (
      "id", "user_id", "edition", "currency", "kind", "title_fa", "title_en",
      "qty", "unit_price", "subtotal", "payable_amount", "payable_usd_micros", "payable_irt", "payable_stars",
      "payment_method", "status", "delivery_type"
    ) VALUES (
      ${orderId}, ${user.id}, ${edition}, ${currency}, 'wallet_topup',
      ${`شارژ کیف‌پول (${labelAmountFa})`}, ${`Wallet Top-Up (${labelAmountEn})`},
      1, ${amount}, ${amount}, ${amount}, ${payableUsdMicros}, ${payableIrt}, ${payableStars},
      ${input.paymentMethod}, 'awaiting_payment', 'auto_stock'
    )
  `);

  const created = await getShopOrderById(db, orderId);
  if (!created) throw new Error('Could not create wallet topup order.');
  return created;
}

export async function setShopOrderPaymentInfo(
  db: Db,
  orderId: string,
  patch: {
    paymentRef?: string | null;
    checkoutUrl?: string | null;
    cardLast4?: string | null;
    status?: ShopOrderStatus;
  },
): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  await db.execute(sql`
    UPDATE "vigas"."shop_orders"
    SET
      "payment_ref" = COALESCE(${patch.paymentRef ?? null}, "payment_ref"),
      "checkout_url" = COALESCE(${patch.checkoutUrl ?? null}, "checkout_url"),
      "card_last4" = COALESCE(${patch.cardLast4 ?? null}, "card_last4"),
      "status" = COALESCE(${patch.status ?? null}, "status"),
      "updated_at" = now()
    WHERE "id" = ${orderId}
  `);
  return getShopOrderById(db, orderId);
}

/**
 * Idempotent fulfillment engine triggered when an order is paid (wallet, AvexPay, OxaPay, Telegram Stars, or Admin card approval).
 */
export async function fulfillPaidShopOrder(
  db: Db,
  orderId: string,
  opts: { paymentRef?: string | null } = {},
): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  const settings = await getShopSettings(db);

  await db.transaction(async (tx) => {
    const ordRows = await tx.execute<Record<string, unknown>>(
      sql`SELECT * FROM "vigas"."shop_orders" WHERE "id" = ${orderId} FOR UPDATE`,
    );
    const ord = ordRows[0];
    if (!ord) return;

    const currentStatus = String(ord.status);
    if (currentStatus === 'delivered' || currentStatus === 'refunded') return;

    const userId = String(ord.user_id);
    const kind = String(ord.kind);
    const currency: ShopCurrency = ord.currency === 'usd' ? 'usd' : 'irt';
    const qty = Math.max(1, Number(ord.qty ?? 1));

    // 1. Wallet top-up order -> credit cash bucket immediately
    if (kind === 'wallet_topup') {
      const topupAmount = Number(ord.subtotal ?? 0);
      const txRef = `wallet_topup:${orderId}`;
      const inserted = await tx.execute<{ id: string }>(sql`
        INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
        VALUES (
          ${randomId('wtx')}, ${userId}, ${currency}, 'cash', 'topup', ${topupAmount},
          ${`شارژ کیف‌پول (${orderId})`}, ${`Wallet top-up (${orderId})`}, ${txRef}
        )
        ON CONFLICT ("reference") DO NOTHING
        RETURNING "id"
      `);
      if (inserted.length > 0) {
        if (currency === 'irt') {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_irt" = "cash_irt" + ${topupAmount}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        } else {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_usd_micros" = "cash_usd_micros" + ${topupAmount}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        }
      }
      await tx.execute(sql`
        UPDATE "vigas"."shop_orders"
        SET
          "status" = 'delivered',
          "payment_ref" = COALESCE(${opts.paymentRef ?? null}, "payment_ref"),
          "delivery_payload" = ${currency === 'irt' ? 'کیف‌پول تومانی شما با موفقیت شارژ شد.' : 'Your USD store wallet has been credited.'},
          "updated_at" = now()
        WHERE "id" = ${orderId}
      `);
      return;
    }

    // 2. Product order: increment stats & referral commission once
    if (currentStatus !== 'paid') {
      await tx.execute(sql`UPDATE "vigas"."shop_users" SET "orders_count" = "orders_count" + 1, "updated_at" = now() WHERE "id" = ${userId}`);
      if (ord.product_slug) {
        await tx.execute(sql`UPDATE "vigas"."shop_products" SET "sold_count" = "sold_count" + ${qty} WHERE "slug" = ${String(ord.product_slug)}`);
      }

      // First-order referral reward for inviter (only when real cash/gateway payment > 0)
      const realPaidUsdMicros = Number(ord.payable_usd_micros ?? 0) + (currency === 'usd' ? Number(ord.wallet_cash_used ?? 0) : Math.round((Number(ord.wallet_cash_used ?? 0) / Math.max(1, settings.usdToIrtRate)) * 1_000_000));
      if (realPaidUsdMicros > 0 && settings.referralPct > 0) {
        const uRows = await tx.execute<{ referred_by: string | null; referral_rewarded: boolean }>(
          sql`SELECT "referred_by", "referral_rewarded" FROM "vigas"."shop_users" WHERE "id" = ${userId} FOR UPDATE`,
        );
        const buyer = uRows[0];
        if (buyer?.referred_by && !buyer.referral_rewarded) {
          const invRows = await tx.execute<{ id: string; edition: string }>(
            sql`SELECT "id", "edition" FROM "vigas"."shop_users" WHERE "id" = ${buyer.referred_by} LIMIT 1`,
          );
          const inviter = invRows[0];
          if (inviter) {
            const commUsdMicros = Math.round((realPaidUsdMicros * settings.referralPct) / 100);
            const invCurrency: ShopCurrency = inviter.edition === 'en' ? 'usd' : 'irt';
            const commAmount = invCurrency === 'usd' ? commUsdMicros : resolveVariantIrt(commUsdMicros, null, settings.usdToIrtRate);
            if (commAmount > 0) {
              await tx.execute(sql`UPDATE "vigas"."shop_users" SET "referral_rewarded" = true WHERE "id" = ${userId}`);
              if (invCurrency === 'irt') {
                await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_irt" = "bonus_irt" + ${commAmount}, "updated_at" = now() WHERE "user_id" = ${inviter.id}`);
              } else {
                await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_usd_micros" = "bonus_usd_micros" + ${commAmount}, "updated_at" = now() WHERE "user_id" = ${inviter.id}`);
              }
              await tx.execute(sql`
                INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
                VALUES (
                  ${randomId('wtx')}, ${inviter.id}, ${invCurrency}, 'bonus', 'referral_reward', ${commAmount},
                  ${`پاداش اولین خرید دوست دعوت‌شده (${orderId})`}, ${`Referral commission (${orderId})`}, ${`ref_comm:${orderId}`}
                )
                ON CONFLICT ("reference") DO NOTHING
              `);
            }
          }
        }
      }
    }

    const deliveryType = String(ord.delivery_type || 'manual') as ShopDeliveryType;
    const variantId = ord.variant_id ? String(ord.variant_id) : '';

    // 3A. Auto-deliver Vigas API Credit straight into `vigas.accounts`!
    if (deliveryType === 'vigas_credit' && variantId) {
      const vRows = await tx.execute<{ credit_usd_micros: number }>(
        sql`SELECT "credit_usd_micros" FROM "vigas"."shop_variants" WHERE "id" = ${variantId} LIMIT 1`,
      );
      const totalCreditMicros = Math.max(0, Number(vRows[0]?.credit_usd_micros ?? ord.payable_usd_micros ?? 0)) * qty;
      const targetEmail = String(ord.customer_input || '').trim().toLowerCase();

      let creditedEmail: string | null = null;
      if (targetEmail && totalCreditMicros > 0) {
        const accRows = await tx.execute<{ account_id: string; email: string }>(sql`
          SELECT a."id" AS account_id, u."email"
          FROM "vigas"."users" u
          INNER JOIN "vigas"."accounts" a ON a."user_id" = u."id"
          WHERE lower(u."email") = ${targetEmail}
          LIMIT 1
        `);
        const acc = accRows[0];
        if (acc) {
          const ledgerRef = `shop_credit:${orderId}`;
          const dupRows = await tx.execute<{ id: number }>(
            sql`SELECT "id" FROM "vigas"."ledger_entries" WHERE "account_id" = ${acc.account_id} AND "reference" = ${ledgerRef} LIMIT 1`,
          );
          if (dupRows.length === 0) {
            await tx.execute(sql`
              UPDATE "vigas"."accounts"
              SET
                "balance_micros" = "balance_micros" + ${totalCreditMicros},
                "lifetime_topup_micros" = "lifetime_topup_micros" + ${totalCreditMicros}
              WHERE "id" = ${acc.account_id}
            `);
            await tx.execute(sql`
              INSERT INTO "vigas"."ledger_entries" ("account_id", "amount_micros", "kind", "reference")
              VALUES (${acc.account_id}, ${totalCreditMicros}, 'topup', ${ledgerRef})
            `);
          }
          creditedEmail = acc.email;
        }
      }

      const creditUsdStr = `$${(totalCreditMicros / 1_000_000).toFixed(2)}`;
      const voucher = `VG-API-${randomId('').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()}`;
      const payload = creditedEmail
        ? `✅ مبلغ ${creditUsdStr} اعتبار API ویگاس به صورت آنی به اکانت ${creditedEmail} در vigas.app/dashboard اضافه شد.`
        : `🎁 کد ووچر اعتبار ${creditUsdStr} ویگاس: ${voucher}\n(ایمیل ${targetEmail || 'واردشده'} هنوز در vigas.app ثبت‌نام نکرده است؛ پس از ثبت‌نام، کد بالا را به پشتیبانی بدهید یا در داشبورد وارد کنید تا آنی شارژ شود.)`;

      await tx.execute(sql`
        UPDATE "vigas"."shop_orders"
        SET
          "status" = 'delivered',
          "payment_ref" = COALESCE(${opts.paymentRef ?? null}, "payment_ref"),
          "delivery_payload" = ${payload},
          "updated_at" = now()
        WHERE "id" = ${orderId}
      `);
      return;
    }

    // 3B. Auto-deliver from encrypted `shop_stock_items` pool if available
    if (deliveryType === 'auto_stock' && variantId) {
      const stockItems = await tx.execute<{ id: string; secret_payload_enc: string }>(sql`
        SELECT "id", "secret_payload_enc"
        FROM "vigas"."shop_stock_items"
        WHERE "variant_id" = ${variantId} AND "status" = 'available'
        ORDER BY "created_at" ASC
        LIMIT ${qty}
        FOR UPDATE SKIP LOCKED
      `);
      if (stockItems.length === qty) {
        const secrets: string[] = [];
        for (const item of stockItems) {
          await tx.execute(sql`
            UPDATE "vigas"."shop_stock_items"
            SET "status" = 'sold', "order_id" = ${orderId}, "sold_at" = now()
            WHERE "id" = ${item.id}
          `);
          secrets.push(decryptUpstreamKey(item.secret_payload_enc) ?? item.secret_payload_enc);
        }
        await tx.execute(sql`
          UPDATE "vigas"."shop_orders"
          SET
            "status" = 'delivered',
            "payment_ref" = COALESCE(${opts.paymentRef ?? null}, "payment_ref"),
            "delivery_payload" = ${secrets.join('\n---\n')},
            "updated_at" = now()
          WHERE "id" = ${orderId}
        `);
        return;
      }
    }

    // 3C. Manual fulfillment (or auto_stock awaiting stock upload): mark `paid` & decrement manual_stock
    if (variantId) {
      await tx.execute(sql`
        UPDATE "vigas"."shop_variants"
        SET "manual_stock" = GREATEST(0, "manual_stock" - ${qty})
        WHERE "id" = ${variantId}
      `);
    }
    await tx.execute(sql`
      UPDATE "vigas"."shop_orders"
      SET
        "status" = 'paid',
        "payment_ref" = COALESCE(${opts.paymentRef ?? null}, "payment_ref"),
        "updated_at" = now()
      WHERE "id" = ${orderId}
    `);
  });

  return getShopOrderById(db, orderId);
}

export async function rejectShopOrder(db: Db, orderId: string, adminNote?: string): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  await db.transaction(async (tx) => {
    const rows = await tx.execute<Record<string, unknown>>(
      sql`SELECT * FROM "vigas"."shop_orders" WHERE "id" = ${orderId} FOR UPDATE`,
    );
    const ord = rows[0];
    if (!ord) throw new AdminInputError('سفارش یافت نشد.');
    const cur = String(ord.status);
    if (cur === 'rejected' || cur === 'refunded') return;

    const userId = String(ord.user_id);
    const currency: ShopCurrency = ord.currency === 'usd' ? 'usd' : 'irt';
    const bonusUsed = Number(ord.bonus_used ?? 0);
    const cashUsed = Number(ord.wallet_cash_used ?? 0);

    if (bonusUsed > 0) {
      const ref = `refund_bonus:${orderId}`;
      const ins = await tx.execute<{ id: string }>(sql`
        INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
        VALUES (${randomId('wtx')}, ${userId}, ${currency}, 'bonus', 'refund', ${bonusUsed}, ${`بازگشت پاداش سفارش ${orderId}`}, ${`Bonus refund ${orderId}`}, ${ref})
        ON CONFLICT ("reference") DO NOTHING
        RETURNING "id"
      `);
      if (ins.length > 0) {
        if (currency === 'irt') {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_irt" = "bonus_irt" + ${bonusUsed}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        } else {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_usd_micros" = "bonus_usd_micros" + ${bonusUsed}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        }
      }
    }

    if (cashUsed > 0) {
      const ref = `refund_cash:${orderId}`;
      const ins = await tx.execute<{ id: string }>(sql`
        INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
        VALUES (${randomId('wtx')}, ${userId}, ${currency}, 'cash', 'refund', ${cashUsed}, ${`بازگشت وجه سفارش ${orderId}`}, ${`Wallet refund ${orderId}`}, ${ref})
        ON CONFLICT ("reference") DO NOTHING
        RETURNING "id"
      `);
      if (ins.length > 0) {
        if (currency === 'irt') {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_irt" = "cash_irt" + ${cashUsed}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        } else {
          await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_usd_micros" = "cash_usd_micros" + ${cashUsed}, "updated_at" = now() WHERE "user_id" = ${userId}`);
        }
      }
    }

    await tx.execute(sql`
      UPDATE "vigas"."shop_orders"
      SET "status" = 'rejected', "admin_note" = COALESCE(${adminNote ?? null}, "admin_note"), "updated_at" = now()
      WHERE "id" = ${orderId}
    `);
  });
  return getShopOrderById(db, orderId);
}

// ── Admin Control Plane Operations ──────────────────────────────────────────

export interface AdminShopMetrics {
  totalOrders: number;
  pendingReviewCount: number;
  paidAwaitingDeliveryCount: number;
  deliveredCount: number;
  grossIrt: number;
  grossUsdMicros: number;
  cogsUsdMicros: number;
  bonusIssuedUsdMicros: number;
  bonusRedeemedUsdMicros: number;
  netProfitUsdMicros: number;
  marketingCoveragePct: number;
  totalUsers: number;
  gateVerifiedUsers: number;
}

export interface AdminShopCouponRow {
  code: string;
  kind: 'percent' | 'fixed';
  percentOff: number;
  amountIrt: number;
  amountUsdMicros: number;
  maxUses: number | null;
  usedCount: number;
  firstOrderOnly: boolean;
  enabled: boolean;
}

export async function adminGetShopOverview(db: Db) {
  await ensureShopTables(db);
  const catalog = await getShopCatalog(db, { includeDisabled: true });
  const rate = Math.max(1, catalog.settings.usdToIrtRate);

  const [ordRows, metricRows, userStatsRows, taskRows, couponRows, userListRows] = await Promise.all([
    db.execute<Record<string, unknown>>(sql`
      SELECT
        o.*,
        u."tg_id",
        COALESCE(u."tg_username", u."email", u."first_name", o."user_id") AS user_display
      FROM "vigas"."shop_orders" o
      LEFT JOIN "vigas"."shop_users" u ON u."id" = o."user_id"
      ORDER BY o."created_at" DESC
      LIMIT 150
    `),
    db.execute<Record<string, unknown>>(sql`
      SELECT
        count(*)::int AS total_orders,
        count(*) FILTER (WHERE "status" = 'pending_review')::int AS pending_review,
        count(*) FILTER (WHERE "status" = 'paid')::int AS paid_waiting,
        count(*) FILTER (WHERE "status" = 'delivered')::int AS delivered_cnt,
        COALESCE(sum("payable_irt") FILTER (WHERE "status" IN ('paid', 'delivered') AND "kind" = 'product'), 0)::bigint AS gross_irt,
        COALESCE(sum("payable_usd_micros") FILTER (WHERE "status" IN ('paid', 'delivered') AND "kind" = 'product'), 0)::bigint AS gross_usd,
        COALESCE(sum("cogs_usd_micros") FILTER (WHERE "status" IN ('paid', 'delivered') AND "kind" = 'product'), 0)::bigint AS cogs_usd
      FROM "vigas"."shop_orders"
    `),
    db.execute<Record<string, unknown>>(sql`
      SELECT
        count(*)::int AS total_users,
        count(*) FILTER (WHERE "channel_joined" = true AND "group_joined" = true)::int AS gate_users
      FROM "vigas"."shop_users"
    `),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_tasks" ORDER BY "sort_order" ASC`),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_coupons" ORDER BY "created_at" DESC`),
    db.execute<Record<string, unknown>>(sql`
      SELECT
        u.*,
        COALESCE(w."cash_irt", 0) AS cash_irt,
        COALESCE(w."bonus_irt", 0) AS bonus_irt,
        COALESCE(w."cash_usd_micros", 0) AS cash_usd_micros,
        COALESCE(w."bonus_usd_micros", 0) AS bonus_usd_micros,
        (SELECT count(*)::int FROM "vigas"."shop_users" r WHERE r."referred_by" = u."id") AS referral_count
      FROM "vigas"."shop_users" u
      LEFT JOIN "vigas"."shop_wallets" w ON w."user_id" = u."id"
      ORDER BY u."created_at" DESC
      LIMIT 100
    `),
  ]);

  const bonusTxRows = await db.execute<{ currency: string; issued: number; redeemed: number }>(sql`
    SELECT
      "currency",
      COALESCE(sum("amount") FILTER (WHERE "bucket" = 'bonus' AND "amount" > 0), 0)::bigint AS issued,
      COALESCE(sum(abs("amount")) FILTER (WHERE "bucket" = 'bonus' AND "amount" < 0), 0)::bigint AS redeemed
    FROM "vigas"."shop_wallet_tx"
    GROUP BY "currency"
  `);

  let bonusIssuedUsdMicros = 0;
  let bonusRedeemedUsdMicros = 0;
  for (const b of bonusTxRows) {
    if (b.currency === 'usd') {
      bonusIssuedUsdMicros += Number(b.issued);
      bonusRedeemedUsdMicros += Number(b.redeemed);
    } else {
      bonusIssuedUsdMicros += Math.round((Number(b.issued) / rate) * 1_000_000);
      bonusRedeemedUsdMicros += Math.round((Number(b.redeemed) / rate) * 1_000_000);
    }
  }

  const m = metricRows[0] ?? {};
  const u = userStatsRows[0] ?? {};
  const grossUsdMicros = Number(m.gross_usd ?? 0);
  const cogsUsdMicros = Number(m.cogs_usd ?? 0);
  const netProfitUsdMicros = grossUsdMicros - cogsUsdMicros;
  const marketingCoveragePct =
    bonusRedeemedUsdMicros > 0
      ? Math.round((Math.max(0, netProfitUsdMicros) / bonusRedeemedUsdMicros) * 100)
      : netProfitUsdMicros > 0
        ? 100
        : 0;

  const metrics: AdminShopMetrics = {
    totalOrders: Number(m.total_orders ?? 0),
    pendingReviewCount: Number(m.pending_review ?? 0),
    paidAwaitingDeliveryCount: Number(m.paid_waiting ?? 0),
    deliveredCount: Number(m.delivered_cnt ?? 0),
    grossIrt: Number(m.gross_irt ?? 0),
    grossUsdMicros,
    cogsUsdMicros,
    bonusIssuedUsdMicros,
    bonusRedeemedUsdMicros,
    netProfitUsdMicros,
    marketingCoveragePct,
    totalUsers: Number(u.total_users ?? 0),
    gateVerifiedUsers: Number(u.gate_users ?? 0),
  };

  const coupons: AdminShopCouponRow[] = couponRows.map((c) => ({
    code: String(c.code),
    kind: c.kind === 'fixed' ? 'fixed' : 'percent',
    percentOff: Number(c.percent_off ?? 10),
    amountIrt: Number(c.amount_irt ?? 0),
    amountUsdMicros: Number(c.amount_usd_micros ?? 0),
    maxUses: c.max_uses === null || c.max_uses === undefined ? null : Number(c.max_uses),
    usedCount: Number(c.used_count ?? 0),
    firstOrderOnly: Boolean(c.first_order_only),
    enabled: Boolean(c.enabled),
  }));

  const tasks = taskRows.map((t) => {
    const prizeTypeRaw = String(t.prize_type || 'cash');
    const prizeType =
      prizeTypeRaw === 'product' || prizeTypeRaw === 'discount' || prizeTypeRaw === 'none'
        ? prizeTypeRaw
        : 'cash';
    let prizePayload: Record<string, unknown> | null = null;
    if (t.prize_payload) {
      try {
        prizePayload = (typeof t.prize_payload === 'string' ? JSON.parse(t.prize_payload) : t.prize_payload) as Record<string, unknown>;
      } catch {
        prizePayload = null;
      }
    }
    return {
      id: String(t.id),
      kind: String(t.kind),
      titleFa: String(t.title_fa),
      titleEn: String(t.title_en),
      descriptionFa: String(t.description_fa ?? ''),
      descriptionEn: String(t.description_en ?? ''),
      targetUrl: String(t.target_url ?? ''),
      icon: String(t.icon || 'spark'),
      imageUrl: String(t.image_url ?? ''),
      handle: String(t.handle ?? ''),
      color: String(t.color || '#ff5b1f'),
      needsEmail: Boolean(t.needs_email),
      instant: Boolean(t.instant),
      prizeType: prizeType as 'cash' | 'product' | 'discount' | 'none',
      prizePayload,
      rewardIrt: Number(t.reward_irt ?? 0),
      rewardUsdMicros: Number(t.reward_usd_micros ?? 0),
      repeatableDaily: Boolean(t.repeatable_daily),
      sortOrder: Number(t.sort_order ?? 100),
      enabled: Boolean(t.enabled),
    };
  });

  const users: ShopUserSummary[] = userListRows.map((r) => ({
    id: String(r.id),
    tgId: r.tg_id ? String(r.tg_id) : null,
    tgUsername: r.tg_username ? String(r.tg_username) : null,
    firstName: String(r.first_name || 'کاربر'),
    lastName: r.last_name ? String(r.last_name) : null,
    photoUrl: null,
    edition: r.edition === 'en' ? 'en' : 'fa',
    email: r.email ? String(r.email) : null,
    vigasUserId: r.vigas_user_id ? String(r.vigas_user_id) : null,
    refCode: String(r.ref_code),
    referredBy: r.referred_by ? String(r.referred_by) : null,
    referralCount: Number(r.referral_count ?? 0),
    channelJoined: Boolean(r.channel_joined),
    groupJoined: Boolean(r.group_joined),
    streakDays: Number(r.streak_days ?? 0),
    lastCheckinDay: r.last_checkin_day ? String(r.last_checkin_day) : null,
    ordersCount: Number(r.orders_count ?? 0),
    isBanned: Boolean(r.is_banned),
    wallet: {
      cashIrt: Number(r.cash_irt ?? 0),
      bonusIrt: Number(r.bonus_irt ?? 0),
      totalIrt: Number(r.cash_irt ?? 0) + Number(r.bonus_irt ?? 0),
      cashUsdMicros: Number(r.cash_usd_micros ?? 0),
      bonusUsdMicros: Number(r.bonus_usd_micros ?? 0),
      totalUsdMicros: Number(r.cash_usd_micros ?? 0) + Number(r.bonus_usd_micros ?? 0),
    },
  }));

  return {
    metrics,
    settings: catalog.settings,
    categories: catalog.categories,
    products: catalog.products,
    orders: ordRows.map(mapOrderRow),
    tasks,
    coupons,
    users,
  };
}

export async function adminUpdateShopSettings(
  db: Db,
  patch: Partial<ShopSettingsData> & { oxapayMerchantKey?: string; prodsellerApiKey?: string },
): Promise<ShopSettingsData> {
  await ensureShopTables(db);
  const cur = await getShopSettings(db);
  const next = { ...cur, ...patch };
  const oxaPlain = patch.oxapayMerchantKey?.trim();
  const oxaEnc = oxaPlain ? encryptUpstreamKey(oxaPlain) : null;
  const psPlain = patch.prodsellerApiKey?.trim();
  const psEnc = psPlain ? encryptUpstreamKey(psPlain) : null;

  await db.execute(sql`
    UPDATE "vigas"."shop_settings"
    SET
      "shop_name_fa" = ${next.shopNameFa.trim() || cur.shopNameFa},
      "shop_name_en" = ${next.shopNameEn.trim() || cur.shopNameEn},
      "bot_username" = ${next.botUsername.trim().replace(/^@/, '')},
      "channel_username" = ${next.channelUsername.trim().replace(/^@/, '')},
      "channel_url" = ${next.channelUrl.trim()},
      "group_username" = ${next.groupUsername.trim().replace(/^@/, '')},
      "group_url" = ${next.groupUrl.trim()},
      "support_username" = ${next.supportUsername.trim().replace(/^@/, '')},
      "require_join_tg" = ${Boolean(next.requireJoinTg)},
      "require_join_web" = ${Boolean(next.requireJoinWeb)},
      "usd_to_irt_rate" = ${Math.max(1000, Math.round(Number(next.usdToIrtRate) || 96_500))},
      "stars_per_usd" = ${Math.max(1, Math.round(Number(next.starsPerUsd) || 55))},
      "max_bonus_pct" = ${Math.min(100, Math.max(0, Math.round(Number(next.maxBonusPct) || 0)))},
      "referral_pct" = ${Math.min(50, Math.max(0, Math.round(Number(next.referralPct) || 0)))},
      "daily_bonus_cap_irt" = ${Math.max(0, Math.round(Number(next.dailyBonusCapIrt) || 0))},
      "daily_bonus_cap_usd_micros" = ${Math.max(0, Math.round(Number(next.dailyBonusCapUsdMicros) || 0))},
      "card_number" = ${next.cardNumber.trim()},
      "card_holder" = ${next.cardHolder.trim()},
      "bank_name" = ${next.bankName.trim()},
      "usdt_trc20_address" = ${next.usdtTrc20Address.trim()},
      "ton_address" = ${next.tonAddress.trim()},
      "oxapay_merchant_key_enc" = COALESCE(${oxaEnc}, "oxapay_merchant_key_enc"),
      "prodseller_api_key_enc" = COALESCE(${psEnc}, "prodseller_api_key_enc"),
      "default_profit_margin_pct" = ${Math.max(0, Math.min(1000, Number(next.defaultProfitMarginPct ?? 30)))},
      "low_balance_alert_usd" = ${Math.max(0, Number(next.lowBalanceAlertUsd ?? 10))},
      "promo_banner_fa" = ${next.promoBannerFa.trim()},
      "promo_banner_en" = ${next.promoBannerEn.trim()},
      "promo_code" = ${next.promoCode.trim().toUpperCase()},
      "updated_at" = now()
    WHERE "id" = 'default'
  `);
  return getShopSettings(db);
}

export async function adminDeliverShopOrder(
  db: Db,
  input: { orderId: string; deliveryPayload: string; adminNote?: string },
): Promise<ShopOrderView | null> {
  await ensureShopTables(db);
  const current = await getShopOrderById(db, input.orderId);
  if (!current) throw new AdminInputError('سفارش یافت نشد.');
  if (current.status === 'pending_review' || current.status === 'awaiting_payment') {
    await fulfillPaidShopOrder(db, input.orderId, { paymentRef: current.paymentRef ?? `admin:${input.orderId}` });
  }
  const payload = input.deliveryPayload.trim();
  if (payload) {
    await db.execute(sql`
      UPDATE "vigas"."shop_orders"
      SET
        "status" = 'delivered',
        "delivery_payload" = ${payload},
        "admin_note" = COALESCE(${input.adminNote ?? null}, "admin_note"),
        "updated_at" = now()
      WHERE "id" = ${input.orderId}
    `);
  }
  return getShopOrderById(db, input.orderId);
}

export async function adminSaveShopProduct(
  db: Db,
  raw: {
    slug: string;
    categorySlug: string;
    section?: ShopSection;
    brand: string;
    brandColor?: string;
    coverTheme?: ShopCoverTheme;
    imageUrl?: string;
    supplierType?: ShopSupplierType;
    supplierProductId?: string;
    profitMarginPct?: number;
    priceMode?: ShopPriceMode;
    deliverableTitleFa?: string;
    deliverableTitleEn?: string;
    deliverableFormatSample?: string;
    postPurchaseNoteFa?: string;
    postPurchaseNoteEn?: string;
    titleFa: string;
    titleEn: string;
    subtitleFa?: string;
    subtitleEn?: string;
    descriptionFa?: string;
    descriptionEn?: string;
    badgeFa?: string;
    badgeEn?: string;
    heroPills?: string[];
    featuresFa?: string[];
    featuresEn?: string[];
    warrantyFa?: string;
    warrantyEn?: string;
    requiresInput?: boolean;
    inputLabelFa?: string;
    inputLabelEn?: string;
    inputPlaceholder?: string;
    rating?: number;
    soldCount?: number;
    todaysPick?: boolean;
    featured?: boolean;
    enabled?: boolean;
    sortOrder?: number;
  },
): Promise<{ slug: string }> {
  await ensureShopTables(db);
  const slug = String(raw.slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length < 2) throw new AdminInputError('شناسه (slug) محصول معتبر نیست.');

  const profitMarginPct = Math.max(0, Math.min(1000, Number(raw.profitMarginPct ?? 30)));
  const priceMode: ShopPriceMode = raw.priceMode === 'fixed' ? 'fixed' : 'margin_auto';
  const supplierType: ShopSupplierType = raw.supplierType ?? 'manual';

  await db.execute(sql`
    INSERT INTO "vigas"."shop_products" (
      "slug", "category_slug", "section", "brand", "brand_color", "cover_theme",
      "image_url", "supplier_type", "supplier_product_id", "profit_margin_pct", "price_mode",
      "deliverable_title_fa", "deliverable_title_en", "deliverable_format_sample",
      "post_purchase_note_fa", "post_purchase_note_en",
      "title_fa", "title_en", "subtitle_fa", "subtitle_en", "description_fa", "description_en",
      "badge_fa", "badge_en", "hero_pills", "features_fa", "features_en",
      "warranty_fa", "warranty_en", "requires_input", "input_label_fa", "input_label_en",
      "input_placeholder", "rating", "sold_count", "todays_pick", "featured", "enabled", "sort_order", "updated_at"
    ) VALUES (
      ${slug}, ${raw.categorySlug || 'ai'}, ${raw.section || 'services'}, ${raw.brand || 'Vigas'},
      ${raw.brandColor || '#FF6A1A'}, ${raw.coverTheme || 'light'},
      ${raw.imageUrl ?? ''}, ${supplierType}, ${raw.supplierProductId ?? ''}, ${profitMarginPct}, ${priceMode},
      ${raw.deliverableTitleFa ?? ''}, ${raw.deliverableTitleEn ?? ''}, ${raw.deliverableFormatSample ?? ''},
      ${raw.postPurchaseNoteFa ?? ''}, ${raw.postPurchaseNoteEn ?? ''},
      ${raw.titleFa.trim()}, ${(raw.titleEn || raw.titleFa).trim()}, ${raw.subtitleFa ?? ''}, ${raw.subtitleEn ?? ''},
      ${raw.descriptionFa ?? ''}, ${raw.descriptionEn ?? ''}, ${raw.badgeFa ?? ''}, ${raw.badgeEn ?? ''},
      ${JSON.stringify(raw.heroPills ?? [])}::jsonb, ${JSON.stringify(raw.featuresFa ?? [])}::jsonb, ${JSON.stringify(raw.featuresEn ?? [])}::jsonb,
      ${raw.warrantyFa ?? ''}, ${raw.warrantyEn ?? ''}, ${Boolean(raw.requiresInput)},
      ${raw.inputLabelFa ?? ''}, ${raw.inputLabelEn ?? ''}, ${raw.inputPlaceholder ?? ''},
      ${Number(raw.rating ?? 4.9)}, ${Math.max(0, Math.round(Number(raw.soldCount ?? 0)))},
      ${Boolean(raw.todaysPick)}, ${Boolean(raw.featured)}, ${raw.enabled !== false}, ${Number(raw.sortOrder ?? 100)}, now()
    )
    ON CONFLICT ("slug") DO UPDATE SET
      "category_slug" = EXCLUDED."category_slug",
      "section" = EXCLUDED."section",
      "brand" = EXCLUDED."brand",
      "brand_color" = EXCLUDED."brand_color",
      "cover_theme" = EXCLUDED."cover_theme",
      "image_url" = EXCLUDED."image_url",
      "supplier_type" = EXCLUDED."supplier_type",
      "supplier_product_id" = EXCLUDED."supplier_product_id",
      "profit_margin_pct" = EXCLUDED."profit_margin_pct",
      "price_mode" = EXCLUDED."price_mode",
      "deliverable_title_fa" = EXCLUDED."deliverable_title_fa",
      "deliverable_title_en" = EXCLUDED."deliverable_title_en",
      "deliverable_format_sample" = EXCLUDED."deliverable_format_sample",
      "post_purchase_note_fa" = EXCLUDED."post_purchase_note_fa",
      "post_purchase_note_en" = EXCLUDED."post_purchase_note_en",
      "title_fa" = EXCLUDED."title_fa",
      "title_en" = EXCLUDED."title_en",
      "subtitle_fa" = EXCLUDED."subtitle_fa",
      "subtitle_en" = EXCLUDED."subtitle_en",
      "description_fa" = EXCLUDED."description_fa",
      "description_en" = EXCLUDED."description_en",
      "badge_fa" = EXCLUDED."badge_fa",
      "badge_en" = EXCLUDED."badge_en",
      "hero_pills" = EXCLUDED."hero_pills",
      "features_fa" = EXCLUDED."features_fa",
      "features_en" = EXCLUDED."features_en",
      "warranty_fa" = EXCLUDED."warranty_fa",
      "warranty_en" = EXCLUDED."warranty_en",
      "requires_input" = EXCLUDED."requires_input",
      "input_label_fa" = EXCLUDED."input_label_fa",
      "input_label_en" = EXCLUDED."input_label_en",
      "input_placeholder" = EXCLUDED."input_placeholder",
      "todays_pick" = EXCLUDED."todays_pick",
      "featured" = EXCLUDED."featured",
      "enabled" = EXCLUDED."enabled",
      "sort_order" = EXCLUDED."sort_order",
      "updated_at" = now()
  `);
  return { slug };
}

export async function adminDeleteShopProduct(db: Db, slug: string): Promise<void> {
  await ensureShopTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_products" WHERE "slug" = ${slug.trim()}`);
}

export async function adminSaveShopVariant(
  db: Db,
  raw: {
    id: string;
    productSlug: string;
    titleFa: string;
    titleEn: string;
    subtitleFa?: string;
    subtitleEn?: string;
    durationLabelFa?: string;
    durationLabelEn?: string;
    priceUsd?: number;
    priceIrt?: number | null;
    costUsd?: number;
    profitMarginPct?: number;
    priceMode?: ShopPriceMode;
    supplierType?: ShopSupplierType;
    supplierProductId?: string;
    requiresEmailActivation?: boolean;
    priceStars?: number | null;
    deliveryType?: ShopDeliveryType;
    creditUsd?: number;
    manualStock?: number;
    maxQty?: number;
    sortOrder?: number;
    enabled?: boolean;
  },
): Promise<{ id: string }> {
  await ensureShopTables(db);
  const id = String(raw.id ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (id.length < 2) throw new AdminInputError('شناسه پلن معتبر نیست.');
  const costUsdMicros = Math.max(0, Math.round(Number(raw.costUsd ?? 0) * 1_000_000));
  const profitMarginPct = Math.max(0, Math.min(1000, Number(raw.profitMarginPct ?? 30)));
  const priceMode: ShopPriceMode = raw.priceMode === 'fixed' ? 'fixed' : 'margin_auto';
  const rawPriceUsdMicros = Math.max(0, Math.round(Number(raw.priceUsd ?? 0) * 1_000_000));
  const priceUsdMicros =
    priceMode === 'margin_auto' && costUsdMicros > 0
      ? computeMarginPriceUsdMicros(costUsdMicros, profitMarginPct)
      : rawPriceUsdMicros;
  const creditUsdMicros = Math.max(0, Math.round(Number(raw.creditUsd ?? 0) * 1_000_000));
  const priceIrt = raw.priceIrt && Number(raw.priceIrt) > 0 ? Math.round(Number(raw.priceIrt)) : null;
  const priceStars = raw.priceStars && Number(raw.priceStars) > 0 ? Math.round(Number(raw.priceStars)) : null;
  const deliveryType: ShopDeliveryType = raw.deliveryType ?? (raw.supplierType === 'prodseller' ? 'prodseller' : 'manual');
  const supplierType: ShopSupplierType = raw.supplierType ?? (deliveryType === 'prodseller' ? 'prodseller' : deliveryType === 'vigas_credit' ? 'vigas_api' : deliveryType === 'auto_stock' ? 'stock_pool' : 'manual');

  await db.execute(sql`
    INSERT INTO "vigas"."shop_variants" (
      "id", "product_slug", "title_fa", "title_en", "subtitle_fa", "subtitle_en",
      "duration_label_fa", "duration_label_en", "price_usd_micros", "price_irt",
      "cost_usd_micros", "profit_margin_pct", "price_mode", "supplier_type", "supplier_product_id",
      "requires_email_activation", "price_stars", "delivery_type", "credit_usd_micros",
      "manual_stock", "max_qty", "sort_order", "enabled"
    ) VALUES (
      ${id}, ${raw.productSlug.trim()}, ${raw.titleFa.trim()}, ${(raw.titleEn || raw.titleFa).trim()},
      ${raw.subtitleFa ?? ''}, ${raw.subtitleEn ?? ''}, ${raw.durationLabelFa ?? '۱ ماهه'}, ${raw.durationLabelEn ?? '1 Month'},
      ${priceUsdMicros}, ${priceIrt}, ${costUsdMicros}, ${profitMarginPct}, ${priceMode}, ${supplierType},
      ${raw.supplierProductId ?? ''}, ${Boolean(raw.requiresEmailActivation)},
      ${priceStars}, ${deliveryType},
      ${creditUsdMicros}, ${Math.max(0, Math.round(Number(raw.manualStock ?? 20)))},
      ${Math.max(1, Math.round(Number(raw.maxQty ?? 10)))}, ${Number(raw.sortOrder ?? 100)}, ${raw.enabled !== false}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "title_fa" = EXCLUDED."title_fa",
      "title_en" = EXCLUDED."title_en",
      "subtitle_fa" = EXCLUDED."subtitle_fa",
      "subtitle_en" = EXCLUDED."subtitle_en",
      "duration_label_fa" = EXCLUDED."duration_label_fa",
      "duration_label_en" = EXCLUDED."duration_label_en",
      "price_usd_micros" = EXCLUDED."price_usd_micros",
      "price_irt" = EXCLUDED."price_irt",
      "cost_usd_micros" = EXCLUDED."cost_usd_micros",
      "profit_margin_pct" = EXCLUDED."profit_margin_pct",
      "price_mode" = EXCLUDED."price_mode",
      "supplier_type" = EXCLUDED."supplier_type",
      "supplier_product_id" = EXCLUDED."supplier_product_id",
      "requires_email_activation" = EXCLUDED."requires_email_activation",
      "price_stars" = EXCLUDED."price_stars",
      "delivery_type" = EXCLUDED."delivery_type",
      "credit_usd_micros" = EXCLUDED."credit_usd_micros",
      "manual_stock" = EXCLUDED."manual_stock",
      "max_qty" = EXCLUDED."max_qty",
      "sort_order" = EXCLUDED."sort_order",
      "enabled" = EXCLUDED."enabled"
  `);
  return { id };
}

export async function adminDeleteShopVariant(db: Db, id: string): Promise<void> {
  await ensureShopTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_variants" WHERE "id" = ${id.trim()}`);
}

export async function adminImportProdSellerCatalog(
  db: Db,
  products: ShopProductView[],
  opts: { replaceNonSupplierSeeds?: boolean } = {},
): Promise<{ importedProducts: number; importedVariants: number }> {
  await ensureShopTables(db);
  if (opts.replaceNonSupplierSeeds) {
    // Disable old unlinked seed products (keep vigas-api active)
    await db.execute(sql`
      UPDATE "vigas"."shop_products"
      SET "enabled" = false, "updated_at" = now()
      WHERE "supplier_type" = 'manual' AND "slug" <> 'vigas-api'
    `);
  }

  let importedProducts = 0;
  let importedVariants = 0;
  for (const p of products) {
    await adminSaveShopProduct(db, {
      slug: p.slug,
      categorySlug: p.categorySlug,
      section: p.section,
      brand: p.brand,
      brandColor: p.brandColor,
      coverTheme: p.coverTheme,
      imageUrl: p.imageUrl,
      supplierType: p.supplierType,
      supplierProductId: p.supplierProductId,
      profitMarginPct: p.profitMarginPct,
      priceMode: p.priceMode,
      deliverableTitleFa: p.deliverableTitleFa,
      deliverableTitleEn: p.deliverableTitleEn,
      deliverableFormatSample: p.deliverableFormatSample,
      postPurchaseNoteFa: p.postPurchaseNoteFa,
      postPurchaseNoteEn: p.postPurchaseNoteEn,
      titleFa: p.titleFa,
      titleEn: p.titleEn,
      subtitleFa: p.subtitleFa,
      subtitleEn: p.subtitleEn,
      descriptionFa: p.descriptionFa,
      descriptionEn: p.descriptionEn,
      badgeFa: p.badgeFa,
      badgeEn: p.badgeEn,
      heroPills: p.heroPills,
      featuresFa: p.featuresFa,
      featuresEn: p.featuresEn,
      warrantyFa: p.warrantyFa,
      warrantyEn: p.warrantyEn,
      requiresInput: p.requiresInput,
      inputLabelFa: p.inputLabelFa,
      inputLabelEn: p.inputLabelEn,
      inputPlaceholder: p.inputPlaceholder,
      rating: p.rating,
      soldCount: p.soldCount,
      todaysPick: p.todaysPick,
      featured: p.featured,
      enabled: p.enabled,
      sortOrder: p.sortOrder,
    });
    importedProducts++;
    for (const v of p.variants) {
      await adminSaveShopVariant(db, {
        id: v.id,
        productSlug: p.slug,
        titleFa: v.titleFa,
        titleEn: v.titleEn,
        subtitleFa: v.subtitleFa,
        subtitleEn: v.subtitleEn,
        durationLabelFa: v.durationLabelFa,
        durationLabelEn: v.durationLabelEn,
        priceUsd: v.priceUsdMicros / 1_000_000,
        priceIrt: v.priceIrtManual,
        costUsd: v.costUsdMicros / 1_000_000,
        profitMarginPct: v.profitMarginPct,
        priceMode: v.priceMode,
        supplierType: v.supplierType,
        supplierProductId: v.supplierProductId,
        requiresEmailActivation: v.requiresEmailActivation,
        priceStars: v.priceStarsManual,
        deliveryType: v.deliveryType,
        creditUsd: v.creditUsdMicros / 1_000_000,
        manualStock: v.availableStock,
        maxQty: v.maxQty,
        sortOrder: v.sortOrder,
        enabled: v.enabled,
      });
      importedVariants++;
    }
  }
  return { importedProducts, importedVariants };
}

export async function adminSyncProdSellerPricesAndStock(
  db: Db,
  items: Array<{ id: string; price: number; inStock: boolean; stock?: number | null; imageUrl?: string; sold?: number }>,
): Promise<{ updatedVariants: number }> {
  await ensureShopTables(db);
  const byId = new Map(items.map((x) => [x.id, x]));
  const rows = await db.execute<Record<string, unknown>>(sql`
    SELECT "id", "product_slug", "supplier_product_id", "profit_margin_pct", "price_mode"
    FROM "vigas"."shop_variants"
    WHERE "supplier_type" = 'prodseller' AND "supplier_product_id" <> ''
  `);

  let updatedVariants = 0;
  for (const r of rows) {
    const psId = String(r.supplier_product_id ?? '');
    const remote = byId.get(psId);
    if (!remote) continue;
    const costUsdMicros = Math.max(0, Math.round(Number(remote.price || 0) * 1_000_000));
    const marginPct = Math.max(0, Number(r.profit_margin_pct ?? 30));
    const priceMode = String(r.price_mode || 'margin_auto');
    const nextStock = remote.inStock ? (typeof remote.stock === 'number' && remote.stock > 0 ? remote.stock : 50) : 0;

    if (priceMode === 'margin_auto' && costUsdMicros > 0) {
      const nextPriceMicros = computeMarginPriceUsdMicros(costUsdMicros, marginPct);
      await db.execute(sql`
        UPDATE "vigas"."shop_variants"
        SET "cost_usd_micros" = ${costUsdMicros}, "price_usd_micros" = ${nextPriceMicros}, "manual_stock" = ${nextStock}
        WHERE "id" = ${String(r.id)}
      `);
    } else {
      await db.execute(sql`
        UPDATE "vigas"."shop_variants"
        SET "cost_usd_micros" = ${costUsdMicros}, "manual_stock" = ${nextStock}
        WHERE "id" = ${String(r.id)}
      `);
    }
    if (remote.imageUrl) {
      await db.execute(sql`
        UPDATE "vigas"."shop_products"
        SET "image_url" = CASE WHEN "image_url" = '' THEN ${remote.imageUrl} ELSE "image_url" END,
            "sold_count" = GREATEST("sold_count", ${Math.max(0, Math.round(Number(remote.sold ?? 0)))})
        WHERE "slug" = ${String(r.product_slug)}
      `);
    }
    updatedVariants++;
  }
  return { updatedVariants };
}

export async function adminAddShopStockItems(db: Db, input: { variantId: string; rawLines: string }): Promise<{ added: number }> {
  await ensureShopTables(db);
  const lines = input.rawLines
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new AdminInputError('حداقل یک خط کد/اکانت وارد کنید.');

  let added = 0;
  for (const line of lines) {
    const enc = encryptUpstreamKey(line);
    await db.execute(sql`
      INSERT INTO "vigas"."shop_stock_items" ("id", "variant_id", "secret_payload_enc", "status")
      VALUES (${randomId('stk')}, ${input.variantId.trim()}, ${enc}, 'available')
    `);
    added++;
  }
  await db.execute(sql`UPDATE "vigas"."shop_variants" SET "delivery_type" = 'auto_stock' WHERE "id" = ${input.variantId.trim()}`);
  return { added };
}

export async function adminSaveShopTask(
  db: Db,
  raw: {
    id: string;
    kind: string;
    titleFa: string;
    titleEn: string;
    descriptionFa?: string;
    descriptionEn?: string;
    targetUrl?: string;
    icon?: string;
    imageUrl?: string;
    handle?: string;
    color?: string;
    needsEmail?: boolean;
    instant?: boolean;
    prizeType?: 'cash' | 'product' | 'discount' | 'none';
    prizePayload?: Record<string, unknown> | null;
    rewardIrt: number;
    rewardUsd: number;
    repeatableDaily?: boolean;
    sortOrder?: number;
    enabled?: boolean;
  },
): Promise<{ id: string }> {
  await ensureShopTables(db);
  const id = String(raw.id ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_');
  if (id.length < 2) throw new AdminInputError('شناسه تسک معتبر نیست.');
  const rewardUsdMicros = Math.max(0, Math.round(Number(raw.rewardUsd) * 1_000_000));
  const rewardIrt = Math.max(0, Math.round(Number(raw.rewardIrt)));
  const prizeType = raw.prizeType ?? 'cash';
  const prizeJson = raw.prizePayload ? JSON.stringify(raw.prizePayload) : null;

  await db.execute(sql`
    INSERT INTO "vigas"."shop_tasks" (
      "id", "kind", "title_fa", "title_en", "description_fa", "description_en",
      "target_url", "icon", "image_url", "handle", "color", "needs_email", "instant",
      "prize_type", "prize_payload", "reward_irt", "reward_usd_micros", "repeatable_daily", "sort_order", "enabled"
    ) VALUES (
      ${id}, ${raw.kind || 'channel'}, ${raw.titleFa.trim()}, ${(raw.titleEn || raw.titleFa).trim()},
      ${raw.descriptionFa ?? ''}, ${raw.descriptionEn ?? ''}, ${raw.targetUrl ?? ''},
      ${raw.icon ?? 'spark'}, ${raw.imageUrl ?? ''}, ${raw.handle ?? ''}, ${raw.color || '#ff5b1f'},
      ${Boolean(raw.needsEmail)}, ${Boolean(raw.instant)}, ${prizeType},
      ${prizeJson ? sql`${prizeJson}::jsonb` : sql`NULL`},
      ${rewardIrt}, ${rewardUsdMicros},
      ${Boolean(raw.repeatableDaily)}, ${Number(raw.sortOrder ?? 100)}, ${raw.enabled !== false}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "kind" = EXCLUDED."kind",
      "title_fa" = EXCLUDED."title_fa",
      "title_en" = EXCLUDED."title_en",
      "description_fa" = EXCLUDED."description_fa",
      "description_en" = EXCLUDED."description_en",
      "target_url" = EXCLUDED."target_url",
      "icon" = EXCLUDED."icon",
      "image_url" = EXCLUDED."image_url",
      "handle" = EXCLUDED."handle",
      "color" = EXCLUDED."color",
      "needs_email" = EXCLUDED."needs_email",
      "instant" = EXCLUDED."instant",
      "prize_type" = EXCLUDED."prize_type",
      "prize_payload" = EXCLUDED."prize_payload",
      "reward_irt" = EXCLUDED."reward_irt",
      "reward_usd_micros" = EXCLUDED."reward_usd_micros",
      "repeatable_daily" = EXCLUDED."repeatable_daily",
      "sort_order" = EXCLUDED."sort_order",
      "enabled" = EXCLUDED."enabled"
  `);
  return { id };
}

export async function adminDeleteShopTask(db: Db, id: string): Promise<void> {
  await ensureShopTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_tasks" WHERE "id" = ${id.trim()}`);
}

export async function adminSaveShopCoupon(
  db: Db,
  raw: {
    code: string;
    kind?: 'percent' | 'fixed';
    percentOff?: number;
    amountIrt?: number;
    amountUsd?: number;
    maxUses?: number | null;
    firstOrderOnly?: boolean;
    enabled?: boolean;
  },
): Promise<{ code: string }> {
  await ensureShopTables(db);
  const code = String(raw.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3) throw new AdminInputError('کد تخفیف باید حداقل ۳ کاراکتر انگلیسی باشد.');

  await db.execute(sql`
    INSERT INTO "vigas"."shop_coupons" (
      "code", "kind", "percent_off", "amount_irt", "amount_usd_micros", "max_uses", "first_order_only", "enabled"
    ) VALUES (
      ${code}, ${raw.kind === 'fixed' ? 'fixed' : 'percent'},
      ${Math.min(95, Math.max(1, Math.round(Number(raw.percentOff ?? 10))))},
      ${Math.max(0, Math.round(Number(raw.amountIrt ?? 0)))},
      ${Math.max(0, Math.round(Number(raw.amountUsd ?? 0) * 1_000_000))},
      ${raw.maxUses && Number(raw.maxUses) > 0 ? Math.round(Number(raw.maxUses)) : null},
      ${Boolean(raw.firstOrderOnly)}, ${raw.enabled !== false}
    )
    ON CONFLICT ("code") DO UPDATE SET
      "kind" = EXCLUDED."kind",
      "percent_off" = EXCLUDED."percent_off",
      "amount_irt" = EXCLUDED."amount_irt",
      "amount_usd_micros" = EXCLUDED."amount_usd_micros",
      "max_uses" = EXCLUDED."max_uses",
      "first_order_only" = EXCLUDED."first_order_only",
      "enabled" = EXCLUDED."enabled"
  `);
  return { code };
}

export async function adminDeleteShopCoupon(db: Db, code: string): Promise<void> {
  await ensureShopTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_coupons" WHERE "code" = ${code.trim().toUpperCase()}`);
}

export async function adminAdjustShopWallet(
  db: Db,
  input: { userId: string; currency: ShopCurrency; bucket: 'cash' | 'bonus'; delta: number; note?: string },
): Promise<ShopUserSummary | null> {
  await ensureShopTables(db);
  const amount = input.currency === 'usd' ? Math.round(input.delta * 1_000_000) : Math.round(input.delta);
  if (!amount) throw new AdminInputError('مقدار تغییر موجودی نمی‌تواند صفر باشد.');

  await db.transaction(async (tx) => {
    if (input.currency === 'irt' && input.bucket === 'cash') {
      await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_irt" = GREATEST(0, "cash_irt" + ${amount}), "updated_at" = now() WHERE "user_id" = ${input.userId}`);
    } else if (input.currency === 'irt' && input.bucket === 'bonus') {
      await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_irt" = GREATEST(0, "bonus_irt" + ${amount}), "updated_at" = now() WHERE "user_id" = ${input.userId}`);
    } else if (input.currency === 'usd' && input.bucket === 'cash') {
      await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "cash_usd_micros" = GREATEST(0, "cash_usd_micros" + ${amount}), "updated_at" = now() WHERE "user_id" = ${input.userId}`);
    } else {
      await tx.execute(sql`UPDATE "vigas"."shop_wallets" SET "bonus_usd_micros" = GREATEST(0, "bonus_usd_micros" + ${amount}), "updated_at" = now() WHERE "user_id" = ${input.userId}`);
    }

    await tx.execute(sql`
      INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
      VALUES (
        ${randomId('wtx')}, ${input.userId}, ${input.currency}, ${input.bucket}, 'admin_adjust', ${amount},
        ${input.note?.trim() || 'اصلاح دستی توسط ادمین'}, ${input.note?.trim() || 'Admin balance adjustment'}, ${`adm:${randomId('')}`}
      )
    `);
  });

  return getShopUserSummary(db, input.userId);
}
