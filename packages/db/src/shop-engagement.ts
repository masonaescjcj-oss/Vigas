import { sql } from 'drizzle-orm';
import { randomId } from '@vigas/core/server';
import { AdminInputError } from './admin';
import type { Db } from './client';
import { ensureShopTables, getShopSettings } from './shop';
import type { ShopEdition } from './shop-seed';

export type ShopBilingual = { en: string; fa: string };
export type ShopFigmaCat = 'all' | 'ai' | 'api' | 'sub' | 'gift';

export type ShopPrizeSpec =
  | { type: 'cash' }
  | { type: 'product'; productId: string; label: ShopBilingual }
  | { type: 'discount'; percent: number; scope: ShopBilingual; cat?: Exclude<ShopFigmaCat, 'all'> }
  | { type: 'none' };

export type ShopFigmaTaskKind = 'channel' | 'group' | 'app' | 'follow' | 'invite';
export type ShopFigmaTaskStatus = 'todo' | 'started' | 'checking' | 'done' | 'review' | 'failed';

export interface ShopFigmaTaskDef {
  id: string;
  kind: ShopFigmaTaskKind;
  title: ShopBilingual;
  desc: ShopBilingual;
  handle: string;
  rewardUsd: number;
  prize?: ShopPrizeSpec;
  color: string;
  imageUrl?: string;
  needsEmail?: boolean;
  instant?: boolean;
  targetUrl?: string;
  progressTarget?: number;
  tag?: 'hot' | 'new';
}

export interface ShopQuestDef {
  id: string;
  title: ShopBilingual;
  desc: ShopBilingual;
  prize: ShopPrizeSpec;
  valueUsd: number;
  tasks: ShopFigmaTaskDef[];
  theme: string;
  imageUrl?: string;
  lockedBy?: string;
  ends: ShopBilingual;
  tag?: ShopBilingual;
  enabled: boolean;
}

export interface ShopUserCouponView {
  id: string;
  code: string;
  percent: number;
  scope: ShopBilingual;
  cat?: Exclude<ShopFigmaCat, 'all'>;
  used: boolean;
  from: ShopBilingual;
  createdAt: string;
}

export interface ShopTaskSubmissionView {
  id: string;
  userId: string;
  userDisplay: string;
  taskId: string;
  taskTitleFa: string;
  taskTitleEn: string;
  questId: string | null;
  status: ShopFigmaTaskStatus;
  submittedEmail: string | null;
  note: string | null;
  grantCode: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopGiftCodeView {
  code: string;
  amountUsdMicros: number;
  amountIrt: number;
  maxUses: number | null;
  usedCount: number;
  enabled: boolean;
  createdAt: string;
}

export interface ShopUserEngagementSnapshot {
  quests: ShopQuestDef[];
  questStates: Record<string, 'closed' | 'open' | 'claimed'>;
  figmaTasks: ShopFigmaTaskDef[];
  taskStates: Record<string, { status: ShopFigmaTaskStatus; email?: string; grantCode?: string }>;
  userCoupons: ShopUserCouponView[];
  checkinDays: number;
  checkedToday: boolean;
}

export interface ShopProductArtMeta {
  bg: string;
  fg: string;
  mark: string;
  sub: string;
  dot?: string;
  dark?: boolean;
  badge?: 'hot' | 'new' | 'best' | 'zero';
  cat: Exclude<ShopFigmaCat, 'all'>;
}

export const SHOP_PRODUCT_ART_MAP: Record<string, ShopProductArtMeta> = {
  chatgpt: { bg: '#ffffff', fg: '#0d0d0d', mark: 'ChatGPT', sub: 'PLUS · OFFICIAL', dot: '#10a37f', badge: 'hot', cat: 'ai' },
  claude: { bg: '#f0e9df', fg: '#1f1e1d', mark: 'Claude', sub: 'PRO · MAX', dot: '#d97757', badge: 'best', cat: 'ai' },
  gemini: { bg: 'linear-gradient(135deg,#1b2a6b,#4c6ef5 55%,#a78bfa)', fg: '#ffffff', mark: 'Gemini', sub: 'AI PRO · 2TB', dark: true, cat: 'ai' },
  midjourney: { bg: '#0b0b0c', fg: '#f5f5f5', mark: 'Midjourney', sub: 'STANDARD · V8', dark: true, cat: 'ai' },
  cursor: { bg: '#141414', fg: '#ffffff', mark: 'Cursor', sub: 'PRO · 1 MONTH', dot: '#ffffff', dark: true, badge: 'new', cat: 'ai' },
  perplexity: { bg: '#0f2a2b', fg: '#e6f4f1', mark: 'perplexity', sub: 'PRO · 12 MONTHS', dot: '#20b8cd', dark: true, cat: 'ai' },
  elevenlabs: { bg: '#ffffff', fg: '#000000', mark: 'IIElevenLabs', sub: 'CREATOR · 3 MONTHS', cat: 'ai' },
  'vigas-api': { bg: 'radial-gradient(120% 120% at 50% 110%,#ff5b1f 0%,#3a1306 45%,#0b0908 75%)', fg: '#ffffff', mark: 'Vigas', sub: 'SK-VG · /V1', dark: true, badge: 'zero', cat: 'api' },
  'vigas-api-credit': { bg: 'radial-gradient(120% 120% at 50% 110%,#ff5b1f 0%,#3a1306 45%,#0b0908 75%)', fg: '#ffffff', mark: 'Vigas', sub: 'SK-VG · /V1', dark: true, badge: 'zero', cat: 'api' },
  'openai-api': { bg: '#f4f4f2', fg: '#0d0d0d', mark: 'OpenAI', sub: 'API · TIER 3', dot: '#0d0d0d', cat: 'api' },
  'anthropic-api': { bg: '#191714', fg: '#f0e9df', mark: 'ANTHROP\\C', sub: 'API · CONSOLE', dark: true, cat: 'api' },
  apple: { bg: 'linear-gradient(135deg,#fdfbfb,#ebedee)', fg: '#111111', mark: 'Apple', sub: 'GIFT CARD · US', dot: '#ff375f', badge: 'hot', cat: 'gift' },
  googleplay: { bg: '#ffffff', fg: '#3c4043', mark: 'Google Play', sub: 'GIFT CARD · US', dot: '#34a853', cat: 'gift' },
  steam: { bg: 'linear-gradient(135deg,#0e1b2b,#1b4a73)', fg: '#ffffff', mark: 'STEAM', sub: 'WALLET · GLOBAL', dark: true, cat: 'gift' },
  psn: { bg: 'linear-gradient(135deg,#00439c,#0070d1)', fg: '#ffffff', mark: 'PlayStation', sub: 'STORE · US', dark: true, cat: 'gift' },
  spotify: { bg: '#121212', fg: '#1ed760', mark: 'Spotify', sub: 'PREMIUM · INDIVIDUAL', dark: true, badge: 'hot', cat: 'sub' },
  youtube: { bg: '#ffffff', fg: '#0f0f0f', mark: 'YouTube', sub: 'PREMIUM · FAMILY', dot: '#ff0033', cat: 'sub' },
  netflix: { bg: '#0a0a0a', fg: '#e50914', mark: 'NETFLIX', sub: 'PREMIUM · 4K', dark: true, cat: 'sub' },
  'telegram-premium': { bg: 'linear-gradient(135deg,#1d1438,#6a4cff 58%,#2aabee)', fg: '#ffffff', mark: 'Telegram', sub: 'PREMIUM · GIFT', dot: '#38bdf8', dark: true, badge: 'best', cat: 'sub' },
  'telegram-stars': { bg: 'linear-gradient(135deg,#2a1f08,#f59e0b 65%,#fde047)', fg: '#ffffff', mark: 'TG Stars', sub: 'INSTANT · XTR', dot: '#fef08a', dark: true, cat: 'sub' },
};

const bi = (en: string, fa: string): ShopBilingual => ({ en, fa });

export const SHOP_FIGMA_TASKS: ShopFigmaTaskDef[] = [
  {
    id: 'ch-vigas',
    kind: 'channel',
    title: bi('Join the Vigas channel', 'عضویت در کانال ویگاس'),
    desc: bi('Drops, deals and price alerts first.', 'تخفیف‌ها و محصولات جدید را زودتر از همه ببینید.'),
    handle: '@VigasChannel',
    targetUrl: 'https://t.me/VigasChannel',
    rewardUsd: 0.3,
    color: '#2aabee',
  },
  {
    id: 'gr-vigas',
    kind: 'group',
    title: bi('Join the Vigas community', 'عضویت در گروه گفتگوی ویگاس'),
    desc: bi('Ask questions and help other builders.', 'سؤال بپرسید و با بقیه کاربران گفتگو کنید.'),
    handle: '@VigasGroup',
    targetUrl: 'https://t.me/VigasGroup',
    rewardUsd: 0.3,
    color: '#2aabee',
  },
  {
    id: 'app-kipo',
    kind: 'app',
    title: bi('Install Kipo Wallet & sign up', 'نصب اپ کیپو والت و ثبت‌نام'),
    desc: bi('Download the app, create an account and submit the email you used.', 'اپ را دانلود کنید، ثبت‌نام کنید و ایمیلی که با آن ثبت‌نام کردید را وارد کنید.'),
    handle: 'Kipo Wallet',
    targetUrl: 'https://vigas.app/tools',
    rewardUsd: 3,
    prize: { type: 'product', productId: 'spotify', label: bi('Spotify Premium · 1 month', 'اسپاتیفای پریمیوم ۱ ماهه') },
    color: '#7c5cff',
    needsEmail: true,
    tag: 'hot',
  },
  {
    id: 'app-vigas',
    kind: 'app',
    title: bi('Create a Vigas API account', 'ساخت حساب در Vigas API'),
    desc: bi('Sign up at vigas.app and get $5 of free credit on top.', 'در vigas.app ثبت‌نام کنید و اعتبار رایگان هم بگیرید.'),
    handle: 'vigas.app',
    targetUrl: 'https://vigas.app/api',
    rewardUsd: 1,
    color: '#ff5b1f',
    needsEmail: true,
    tag: 'new',
  },
  {
    id: 'ch-ainews',
    kind: 'channel',
    title: bi('Join AI News FA', 'عضویت در کانال اخبار هوش مصنوعی'),
    desc: bi('Daily digest of model launches.', 'خلاصه روزانه خبرهای مدل‌های جدید.'),
    handle: '@ai_news_fa',
    targetUrl: 'https://t.me/VigasChannel',
    rewardUsd: 2,
    prize: { type: 'discount', percent: 20, scope: bi('Gift cards', 'گیفت کارت‌ها'), cat: 'gift' },
    color: '#2aabee',
  },
  {
    id: 'x-vigas',
    kind: 'follow',
    title: bi('Follow Vigas on X', 'فالو کردن ویگاس در X'),
    desc: bi('Benchmarks and router stats every week.', 'بنچمارک‌ها و آمار هفتگی مدل‌ها.'),
    handle: '@vigas_ai',
    targetUrl: 'https://x.com/vigas_ai',
    rewardUsd: 0.2,
    color: '#111111',
  },
  {
    id: 'invite-3',
    kind: 'invite',
    title: bi('Invite 3 friends', 'دعوت از ۳ دوست'),
    desc: bi('They join through your link and make a first purchase.', 'با لینک شما وارد شوند و اولین خریدشان را انجام دهند.'),
    handle: 't.me/vigasai',
    rewardUsd: 9,
    prize: { type: 'product', productId: 'chatgpt', label: bi('ChatGPT Plus · 1 month', 'ChatGPT Plus یک ماهه') },
    color: '#dcae5c',
    progressTarget: 3,
  },
];

const nonePrize: ShopPrizeSpec = { type: 'none' };
const subTask = (
  id: string,
  kind: ShopFigmaTaskKind,
  title: ShopBilingual,
  handle: string,
  color: string,
  extra: Partial<ShopFigmaTaskDef> = {},
): ShopFigmaTaskDef => ({
  id,
  kind,
  title,
  desc: bi('', ''),
  handle,
  rewardUsd: 0,
  prize: nonePrize,
  color,
  ...extra,
});

export const SHOP_SEED_QUESTS: ShopQuestDef[] = [
  {
    id: 'box-gemini',
    title: bi('Gemini box', 'باکس Gemini'),
    desc: bi('Finish 4 quick tasks and get Google AI Pro for 6 months — on us.', '۴ تسک ساده را انجام بده و اشتراک ۶ ماهه Google AI Pro را هدیه بگیر.'),
    prize: { type: 'product', productId: 'gemini', label: bi('Google AI Pro · 6 months', 'اشتراک Gemini ۶ ماهه') },
    valueUsd: 48,
    theme: 'linear-gradient(140deg,#1b2a6b 0%,#4c6ef5 55%,#a78bfa 100%)',
    ends: bi('2 days left', '۲ روز باقی‌مانده'),
    tag: bi('Most popular', 'محبوب‌ترین'),
    enabled: true,
    tasks: [
      subTask('qg-ch', 'channel', bi('Join @VigasChannel', 'عضویت در کانال @VigasChannel'), '@VigasChannel', '#2aabee'),
      subTask('qg-gr', 'group', bi('Join @VigasGroup', 'عضویت در گروه @VigasGroup'), '@VigasGroup', '#2aabee'),
      subTask('qg-x', 'follow', bi('Follow @vigas_ai on X', 'فالو @vigas_ai در X'), '@vigas_ai', '#111111'),
      subTask('qg-app', 'app', bi('Sign up on Kipo Wallet', 'ثبت‌نام در کیپو والت'), 'Kipo Wallet', '#7c5cff', {
        needsEmail: true,
        instant: true,
        desc: bi('Install, sign up and submit your email.', 'اپ را نصب و ثبت‌نام کنید و ایمیل را وارد کنید.'),
      }),
    ],
  },
  {
    id: 'box-50',
    title: bi('50% off box', 'باکس تخفیف ۵۰٪'),
    desc: bi('Unlock a one-time 50% discount code on any AI tool.', 'یک کد تخفیف ۵۰ درصدی یک‌بارمصرف برای همه ابزارهای هوش مصنوعی.'),
    prize: { type: 'discount', percent: 50, scope: bi('AI tools', 'ابزارهای هوش مصنوعی'), cat: 'ai' },
    valueUsd: 30,
    theme: 'linear-gradient(140deg,#3a1608 0%,#ff5b1f 60%,#ffb27a 100%)',
    ends: bi('5 days left', '۵ روز باقی‌مانده'),
    enabled: true,
    tasks: [
      subTask('q5-ch', 'channel', bi('Join @ai_tools_fa', 'عضویت در کانال @ai_tools_fa'), '@ai_tools_fa', '#2aabee'),
      subTask('q5-gr', 'group', bi('Join @prompt_lab', 'عضویت در گروه @prompt_lab'), '@prompt_lab', '#2aabee'),
      subTask('q5-ig', 'follow', bi('Follow @vigas.store on Instagram', 'فالو @vigas.store در اینستاگرام'), '@vigas.store', '#d62976'),
      subTask('q5-app', 'app', bi('Create a Vigas API account', 'ساخت حساب Vigas API'), 'vigas.app', '#ff5b1f', {
        needsEmail: true,
        instant: true,
        desc: bi('Sign up at vigas.app and submit your email.', 'در vigas.app ثبت‌نام کنید و ایمیل را وارد کنید.'),
      }),
    ],
  },
  {
    id: 'box-claude',
    title: bi('Claude box', 'باکس Claude'),
    desc: bi('Unlocks after the Gemini box. Claude Pro for a month.', 'بعد از باکس Gemini باز می‌شود. اشتراک یک‌ماهه Claude Pro.'),
    prize: { type: 'product', productId: 'claude', label: bi('Claude Pro · 1 month', 'Claude Pro یک ماهه') },
    valueUsd: 20,
    theme: 'linear-gradient(140deg,#2a1d14 0%,#d97757 70%,#f0e9df 120%)',
    lockedBy: 'box-gemini',
    ends: bi('New this week', 'جدید این هفته'),
    enabled: true,
    tasks: [
      subTask('qc-ch', 'channel', bi('Join @claude_fa', 'عضویت در کانال @claude_fa'), '@claude_fa', '#2aabee'),
      subTask('qc-gr', 'group', bi('Join @vibe_coders', 'عضویت در گروه @vibe_coders'), '@vibe_coders', '#2aabee'),
      subTask('qc-x', 'follow', bi('Follow @vigas_ai on X', 'فالو @vigas_ai در X'), '@vigas_ai', '#111111'),
      subTask('qc-app', 'app', bi('Sign up on Kipo Wallet', 'ثبت‌نام در کیپو والت'), 'Kipo Wallet', '#7c5cff', {
        needsEmail: true,
        instant: true,
      }),
    ],
  },
];

export const ALL_SHOP_FIGMA_TASKS: ShopFigmaTaskDef[] = [
  ...SHOP_FIGMA_TASKS,
  ...SHOP_SEED_QUESTS.flatMap((q) => q.tasks),
];

export const SHOP_SEED_GIFT_CODES = [
  { code: 'VIGAS5', amountUsdMicros: 5_000_000, maxUses: 500 },
  { code: 'WELCOME2', amountUsdMicros: 2_000_000, maxUses: 1000 },
] as const;

export function findFigmaTaskById(taskId: string): { task: ShopFigmaTaskDef; questId: string | null } | null {
  const top = SHOP_FIGMA_TASKS.find((t) => t.id === taskId);
  if (top) return { task: top, questId: null };
  for (const q of SHOP_SEED_QUESTS) {
    const sub = q.tasks.find((t) => t.id === taskId);
    if (sub) return { task: sub, questId: q.id };
  }
  return null;
}

export function generateDeliveryCode(prefix = 'VG'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = randomId('').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() + 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const seg = (start: number) =>
    Array.from({ length: 4 }, (_, i) => chars[(raw.charCodeAt(start + i) + i * 7) % chars.length]).join('');
  return `${prefix}-${seg(0)}-${seg(4)}-${seg(8)}`;
}

/**
 * Card-to-card amount with a 3-digit suffix so the transfer can be matched to its order.
 * With a seed (the order id) the suffix is stable, so the customer, the receipt step and the
 * admin notification all show the same amount.
 */
export function computeUniqueCardAmount(baseIrt: number, seed?: string): number {
  const clean = Math.max(1_000, Math.round(baseIrt / 1000) * 1000);
  let n: number;
  if (seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    n = h % 878;
  } else {
    n = Math.floor(Math.random() * 878);
  }
  return clean + 111 + n;
}

let ensuredEngagement = false;
let ensureEngagementPromise: Promise<void> | null = null;

export async function ensureShopEngagementTables(db: Db): Promise<void> {
  await ensureShopTables(db);
  if (ensuredEngagement) return;
  ensureEngagementPromise ??= (async () => {
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_orders"
      ADD COLUMN IF NOT EXISTS "exact_irt_amount" bigint,
      ADD COLUMN IF NOT EXISTS "crypto_coin" text,
      ADD COLUMN IF NOT EXISTS "receipt_note" text
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_settings"
      ADD COLUMN IF NOT EXISTS "usdt_bep20_address" text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS "trx_address" text NOT NULL DEFAULT ''
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_quests" (
        "id" text PRIMARY KEY NOT NULL,
        "title_fa" text NOT NULL,
        "title_en" text NOT NULL,
        "desc_fa" text NOT NULL DEFAULT '',
        "desc_en" text NOT NULL DEFAULT '',
        "theme" text NOT NULL DEFAULT '',
        "image_url" text NOT NULL DEFAULT '',
        "locked_by" text,
        "ends_fa" text NOT NULL DEFAULT '',
        "ends_en" text NOT NULL DEFAULT '',
        "tag_fa" text,
        "tag_en" text,
        "value_usd" real NOT NULL DEFAULT 20,
        "prize_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "tasks_json" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "sort_order" integer NOT NULL DEFAULT 100,
        "enabled" boolean NOT NULL DEFAULT true,
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`
      ALTER TABLE "vigas"."shop_quests"
      ADD COLUMN IF NOT EXISTS "image_url" text NOT NULL DEFAULT ''
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_user_quests" (
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "quest_id" text NOT NULL,
        "status" text NOT NULL DEFAULT 'closed',
        "grant_code" text,
        "grant_order_id" text,
        "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
        PRIMARY KEY ("user_id", "quest_id")
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_task_submissions" (
        "id" text PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "task_id" text NOT NULL,
        "quest_id" text,
        "status" text NOT NULL DEFAULT 'started',
        "submitted_email" text,
        "note" text,
        "grant_code" text,
        "reviewed_by" text,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(
      sql`CREATE UNIQUE INDEX IF NOT EXISTS "shop_task_sub_user_task_idx" ON "vigas"."shop_task_submissions" ("user_id", "task_id")`,
    );

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_user_coupons" (
        "id" text PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "code" text NOT NULL,
        "percent_off" integer NOT NULL DEFAULT 10,
        "scope_fa" text NOT NULL DEFAULT 'همه محصولات',
        "scope_en" text NOT NULL DEFAULT 'Any product',
        "cat" text,
        "from_fa" text NOT NULL DEFAULT 'هدیه',
        "from_en" text NOT NULL DEFAULT 'Reward',
        "used" boolean NOT NULL DEFAULT false,
        "used_order_id" text,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);
    await db.execute(
      sql`CREATE UNIQUE INDEX IF NOT EXISTS "shop_user_coupons_user_code_idx" ON "vigas"."shop_user_coupons" ("user_id", "code")`,
    );

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_gift_codes" (
        "code" text PRIMARY KEY NOT NULL,
        "amount_usd_micros" bigint NOT NULL DEFAULT 5000000,
        "amount_irt" bigint NOT NULL DEFAULT 0,
        "max_uses" integer,
        "used_count" integer NOT NULL DEFAULT 0,
        "enabled" boolean NOT NULL DEFAULT true,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vigas"."shop_gift_redemptions" (
        "code" text NOT NULL REFERENCES "vigas"."shop_gift_codes"("code") ON DELETE CASCADE,
        "user_id" text NOT NULL REFERENCES "vigas"."shop_users"("id") ON DELETE CASCADE,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        PRIMARY KEY ("code", "user_id")
      )
    `);

    // Seed quests idempotently
    for (let i = 0; i < SHOP_SEED_QUESTS.length; i++) {
      const q = SHOP_SEED_QUESTS[i]!;
      await db.execute(sql`
        INSERT INTO "vigas"."shop_quests" (
          "id", "title_fa", "title_en", "desc_fa", "desc_en", "theme", "locked_by",
          "ends_fa", "ends_en", "tag_fa", "tag_en", "value_usd", "prize_json", "tasks_json", "sort_order", "enabled"
        ) VALUES (
          ${q.id}, ${q.title.fa}, ${q.title.en}, ${q.desc.fa}, ${q.desc.en}, ${q.theme}, ${q.lockedBy ?? null},
          ${q.ends.fa}, ${q.ends.en}, ${q.tag?.fa ?? null}, ${q.tag?.en ?? null}, ${q.valueUsd},
          ${JSON.stringify(q.prize)}::jsonb, ${JSON.stringify(q.tasks)}::jsonb, ${(i + 1) * 10}, true
        ) ON CONFLICT ("id") DO NOTHING
      `);
    }

    // Seed default gift codes
    for (const g of SHOP_SEED_GIFT_CODES) {
      await db.execute(sql`
        INSERT INTO "vigas"."shop_gift_codes" ("code", "amount_usd_micros", "amount_irt", "max_uses", "enabled")
        VALUES (${g.code}, ${g.amountUsdMicros}, 0, ${g.maxUses}, true)
        ON CONFLICT ("code") DO NOTHING
      `);
    }

    ensuredEngagement = true;
  })().finally(() => {
    ensureEngagementPromise = null;
  });
  await ensureEngagementPromise;
}

export function getPreviewEngagementSnapshot(): ShopUserEngagementSnapshot {
  return {
    quests: SHOP_SEED_QUESTS,
    questStates: Object.fromEntries(SHOP_SEED_QUESTS.map((q) => [q.id, 'closed'])),
    figmaTasks: SHOP_FIGMA_TASKS,
    taskStates: {},
    userCoupons: [
      {
        id: 'cpn_welcome10',
        code: 'WELCOME10',
        percent: 10,
        scope: bi('Any product', 'همه محصولات'),
        used: false,
        from: bi('Welcome gift', 'هدیه خوش‌آمدگویی'),
        createdAt: new Date().toISOString(),
      },
    ],
    checkinDays: 3,
    checkedToday: false,
  };
}

function utcDayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function normalizeTaskKind(kind: string): ShopFigmaTaskKind {
  const k = kind.toLowerCase();
  if (k === 'channel' || k === 'join_channel') return 'channel';
  if (k === 'group' || k === 'join_group') return 'group';
  if (k === 'app' || k === 'try_vigas_chat') return 'app';
  if (k === 'invite' || k === 'invite_friend') return 'invite';
  return 'follow';
}

function mapDbTaskRowToFigmaTask(r: Record<string, unknown>, usdToIrtRate: number): ShopFigmaTaskDef {
  const kind = normalizeTaskKind(String(r.kind || 'follow'));
  const rewardUsdMicros = Number(r.reward_usd_micros ?? 0);
  const rewardIrt = Number(r.reward_irt ?? 0);
  const rewardUsd =
    rewardUsdMicros > 0
      ? Number((rewardUsdMicros / 1_000_000).toFixed(2))
      : rewardIrt > 0
        ? Number((rewardIrt / Math.max(1, usdToIrtRate)).toFixed(2))
        : 0.25;
  const prizeType = String(r.prize_type || 'cash');
  let prize: ShopPrizeSpec | undefined;
  if (prizeType === 'none') {
    prize = { type: 'none' };
  } else if (prizeType === 'discount' || prizeType === 'product') {
    try {
      const payload = (typeof r.prize_payload === 'string' ? JSON.parse(r.prize_payload) : r.prize_payload) as Record<string, unknown> | null;
      if (prizeType === 'discount' && payload) {
        prize = {
          type: 'discount',
          percent: Math.min(90, Math.max(1, Number(payload.percent ?? 10))),
          scope: bi(String(payload.scopeEn ?? 'Any product'), String(payload.scopeFa ?? 'همه محصولات')),
          ...(payload.cat ? { cat: String(payload.cat) as Exclude<ShopFigmaCat, 'all'> } : {}),
        };
      } else if (prizeType === 'product' && payload) {
        prize = {
          type: 'product',
          productId: String(payload.productId ?? 'vigas-api'),
          label: bi(String(payload.labelEn ?? 'Gift subscription'), String(payload.labelFa ?? 'اشتراک هدیه')),
        };
      }
    } catch {
      prize = { type: 'cash' };
    }
  }

  const targetUrl = String(r.target_url ?? '').trim();
  const handle =
    String(r.handle ?? '').trim() ||
    (targetUrl.includes('t.me/') ? `@${targetUrl.split('t.me/')[1]?.split(/[?/]/)[0] ?? ''}` : targetUrl || 'Vigas');
  const imageUrl = String(r.image_url ?? '').trim();

  return {
    id: String(r.id),
    kind,
    title: bi(String(r.title_en || r.title_fa), String(r.title_fa || r.title_en)),
    desc: bi(String(r.description_en ?? ''), String(r.description_fa ?? '')),
    handle,
    rewardUsd,
    ...(prize ? { prize } : {}),
    color: String(r.color || (kind === 'channel' || kind === 'group' ? '#2aabee' : kind === 'app' ? '#7c5cff' : '#ff5b1f')),
    ...(imageUrl ? { imageUrl } : {}),
    ...(Boolean(r.needs_email) || kind === 'app' ? { needsEmail: Boolean(r.needs_email) } : {}),
    ...(Boolean(r.instant) ? { instant: true } : {}),
    ...(targetUrl ? { targetUrl } : {}),
  };
}

export async function findFigmaTaskInDb(
  db: Db,
  taskId: string,
): Promise<{ task: ShopFigmaTaskDef; questId: string | null } | null> {
  await ensureShopEngagementTables(db);
  const settings = await getShopSettings(db);

  // 1. Check custom/admin `shop_tasks` table first
  const taskRows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_tasks" WHERE "id" = ${taskId} LIMIT 1`,
  );
  if (taskRows[0]) {
    return { task: mapDbTaskRowToFigmaTask(taskRows[0], settings.usdToIrtRate), questId: null };
  }

  // 2. Check sub-tasks inside DB `shop_quests`
  const questRows = await db.execute<{ id: string; tasks_json: unknown }>(
    sql`SELECT "id", "tasks_json" FROM "vigas"."shop_quests"`,
  );
  for (const qr of questRows) {
    const list = (typeof qr.tasks_json === 'string' ? JSON.parse(qr.tasks_json) : qr.tasks_json) as ShopFigmaTaskDef[];
    if (Array.isArray(list)) {
      const hit = list.find((t) => t.id === taskId);
      if (hit) return { task: hit, questId: qr.id };
    }
  }

  // 3. Fallback to built-in seed tasks
  return findFigmaTaskById(taskId);
}

export async function getUserEngagementSnapshot(db: Db, userId: string): Promise<ShopUserEngagementSnapshot> {
  await ensureShopEngagementTables(db);
  const settings = await getShopSettings(db);

  // Ensure WELCOME10 welcome ticket exists for this user once
  await db.execute(sql`
    INSERT INTO "vigas"."shop_user_coupons" (
      "id", "user_id", "code", "percent_off", "scope_fa", "scope_en", "cat", "from_fa", "from_en", "used"
    ) VALUES (
      ${randomId('ucp')}, ${userId}, 'WELCOME10', 10, 'همه محصولات', 'Any product', NULL, 'هدیه خوش‌آمدگویی', 'Welcome gift', false
    ) ON CONFLICT ("user_id", "code") DO NOTHING
  `);

  const [questRows, dbTaskRows, userQuestRows, subRows, couponRows, userRows] = await Promise.all([
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_quests" WHERE "enabled" = true ORDER BY "sort_order" ASC`),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_tasks" WHERE "enabled" = true AND "kind" <> 'daily_checkin' ORDER BY "sort_order" ASC, "id" ASC`),
    db.execute<{ quest_id: string; status: string }>(sql`SELECT "quest_id", "status" FROM "vigas"."shop_user_quests" WHERE "user_id" = ${userId}`),
    db.execute<{ task_id: string; status: string; submitted_email: string | null; grant_code: string | null }>(
      sql`SELECT "task_id", "status", "submitted_email", "grant_code" FROM "vigas"."shop_task_submissions" WHERE "user_id" = ${userId}`,
    ),
    db.execute<Record<string, unknown>>(
      sql`SELECT * FROM "vigas"."shop_user_coupons" WHERE "user_id" = ${userId} ORDER BY "used" ASC, "created_at" DESC`,
    ),
    db.execute<{ streak_days: number; last_checkin_day: string | null }>(
      sql`SELECT "streak_days", "last_checkin_day" FROM "vigas"."shop_users" WHERE "id" = ${userId} LIMIT 1`,
    ),
  ]);

  const quests: ShopQuestDef[] = questRows.map((r) => ({
    id: String(r.id),
    title: bi(String(r.title_en), String(r.title_fa)),
    desc: bi(String(r.desc_en ?? ''), String(r.desc_fa ?? '')),
    theme: String(r.theme ?? ''),
    ...(String(r.image_url ?? '').trim() ? { imageUrl: String(r.image_url).trim() } : {}),
    lockedBy: r.locked_by ? String(r.locked_by) : undefined,
    ends: bi(String(r.ends_en ?? ''), String(r.ends_fa ?? '')),
    tag: r.tag_en ? bi(String(r.tag_en), String(r.tag_fa ?? r.tag_en)) : undefined,
    valueUsd: Number(r.value_usd ?? 20),
    prize: (typeof r.prize_json === 'string' ? JSON.parse(r.prize_json) : r.prize_json) as ShopPrizeSpec,
    tasks: (typeof r.tasks_json === 'string' ? JSON.parse(r.tasks_json) : r.tasks_json) as ShopFigmaTaskDef[],
    enabled: Boolean(r.enabled),
  }));

  const figmaTasks: ShopFigmaTaskDef[] =
    dbTaskRows.length > 0
      ? dbTaskRows.map((r) => mapDbTaskRowToFigmaTask(r, settings.usdToIrtRate))
      : SHOP_FIGMA_TASKS;

  const questStates: Record<string, 'closed' | 'open' | 'claimed'> = {};
  for (const q of quests) questStates[q.id] = 'closed';
  for (const uq of userQuestRows) {
    if (uq.status === 'open' || uq.status === 'claimed' || uq.status === 'closed') {
      questStates[uq.quest_id] = uq.status;
    }
  }

  const taskStates: Record<string, { status: ShopFigmaTaskStatus; email?: string; grantCode?: string }> = {};
  for (const s of subRows) {
    taskStates[s.task_id] = {
      status: (s.status as ShopFigmaTaskStatus) || 'todo',
      ...(s.submitted_email ? { email: s.submitted_email } : {}),
      ...(s.grant_code ? { grantCode: s.grant_code } : {}),
    };
  }

  const userCoupons: ShopUserCouponView[] = couponRows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    percent: Number(r.percent_off ?? 10),
    scope: bi(String(r.scope_en ?? 'Any product'), String(r.scope_fa ?? 'همه محصولات')),
    cat: r.cat ? (String(r.cat) as Exclude<ShopFigmaCat, 'all'>) : undefined,
    used: Boolean(r.used),
    from: bi(String(r.from_en ?? 'Reward'), String(r.from_fa ?? 'هدیه')),
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
  }));

  const uRow = userRows[0];
  const today = utcDayKey();
  const checkedToday = uRow?.last_checkin_day === today;
  const checkinDays = Math.min(7, Math.max(0, Number(uRow?.streak_days ?? 0)));

  return {
    quests,
    questStates,
    figmaTasks,
    taskStates,
    userCoupons,
    checkinDays,
    checkedToday,
  };
}

async function grantPrizeToUser(
  db: Db,
  input: {
    userId: string;
    prize: ShopPrizeSpec | undefined;
    rewardUsd: number;
    sourceTitleFa: string;
    sourceTitleEn: string;
    referenceKey: string;
    edition: ShopEdition;
  },
): Promise<{ grantCode?: string; grantOrderId?: string; rewardIrt?: number; rewardUsd?: number }> {
  const settings = await getShopSettings(db);
  const prize = input.prize;

  if (!prize || prize.type === 'cash') {
    const usdMicros = Math.max(0, Math.round(input.rewardUsd * 1_000_000));
    const irt = Math.max(0, Math.round((input.rewardUsd * settings.usdToIrtRate) / 1000) * 1000);
    if (usdMicros > 0 || irt > 0) {
      await db.execute(sql`
        UPDATE "vigas"."shop_wallets"
        SET "bonus_irt" = "bonus_irt" + ${irt}, "bonus_usd_micros" = "bonus_usd_micros" + ${usdMicros}, "updated_at" = now()
        WHERE "user_id" = ${input.userId}
      `);
      await db.execute(sql`
        INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
        VALUES (
          ${randomId('wtx')}, ${input.userId}, ${input.edition === 'fa' ? 'irt' : 'usd'}, 'bonus', 'task_reward',
          ${input.edition === 'fa' ? irt : usdMicros}, ${input.sourceTitleFa}, ${input.sourceTitleEn}, ${input.referenceKey}
        ) ON CONFLICT ("reference") DO NOTHING
      `);
    }
    return { rewardIrt: irt, rewardUsd: input.rewardUsd };
  }

  if (prize.type === 'discount') {
    const code = `VG${prize.percent}-${randomId('').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`;
    await db.execute(sql`
      INSERT INTO "vigas"."shop_user_coupons" (
        "id", "user_id", "code", "percent_off", "scope_fa", "scope_en", "cat", "from_fa", "from_en", "used"
      ) VALUES (
        ${randomId('ucp')}, ${input.userId}, ${code}, ${prize.percent},
        ${prize.scope.fa}, ${prize.scope.en}, ${prize.cat ?? null},
        ${input.sourceTitleFa}, ${input.sourceTitleEn}, false
      ) ON CONFLICT ("user_id", "code") DO NOTHING
    `);
    return { grantCode: code };
  }

  if (prize.type === 'product') {
    const orderId = `GFT-${randomId('').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`;
    const deliveryCode = generateDeliveryCode('GIFT');
    await db.execute(sql`
      INSERT INTO "vigas"."shop_orders" (
        "id", "user_id", "edition", "currency", "kind", "product_slug", "variant_id",
        "title_fa", "title_en", "qty", "customer_input", "unit_price", "subtotal",
        "payable_amount", "payable_usd_micros", "payable_irt", "payable_stars",
        "payment_method", "payment_ref", "status", "delivery_type", "delivery_payload", "admin_note"
      ) VALUES (
        ${orderId}, ${input.userId}, ${input.edition}, ${input.edition === 'fa' ? 'irt' : 'usd'}, 'product',
        ${prize.productId}, ${`${prize.productId}-gift`},
        ${prize.label.fa}, ${prize.label.en}, 1, '', 0, 0, 0, 0, 0, 0,
        'wallet', ${input.referenceKey}, 'delivered', 'auto_stock', ${deliveryCode}, ${`هدیه: ${input.sourceTitleFa}`}
      ) ON CONFLICT ("id") DO NOTHING
    `);
    return { grantCode: deliveryCode, grantOrderId: orderId };
  }

  return {};
}

export async function performShopTaskAction(
  db: Db,
  input: {
    userId: string;
    taskId: string;
    action: 'start' | 'verify';
    email?: string;
    botVerified?: boolean;
    edition: ShopEdition;
  },
): Promise<{
  status: ShopFigmaTaskStatus;
  grantCode?: string;
  grantOrderId?: string;
  messageFa?: string;
  messageEn?: string;
}> {
  await ensureShopEngagementTables(db);
  const found = await findFigmaTaskInDb(db, input.taskId);
  if (!found) throw new AdminInputError('تسک مورد نظر یافت نشد.');
  const { task, questId } = found;

  const existingRows = await db.execute<{ status: string; grant_code: string | null }>(
    sql`SELECT "status", "grant_code" FROM "vigas"."shop_task_submissions" WHERE "user_id" = ${input.userId} AND "task_id" = ${task.id} LIMIT 1`,
  );
  const existing = existingRows[0];
  if (existing?.status === 'done') {
    return { status: 'done', grantCode: existing.grant_code ?? undefined };
  }

  if (input.action === 'start') {
    await db.execute(sql`
      INSERT INTO "vigas"."shop_task_submissions" ("id", "user_id", "task_id", "quest_id", "status", "updated_at")
      VALUES (${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'started', now())
      ON CONFLICT ("user_id", "task_id") DO UPDATE SET
        "status" = CASE WHEN "vigas"."shop_task_submissions"."status" = 'done' THEN 'done' ELSE 'started' END,
        "updated_at" = now()
    `);
    return { status: 'started' };
  }

  // action === 'verify'
  if (task.needsEmail) {
    const cleanEmail = (input.email ?? '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AdminInputError('لطفاً یک ایمیل معتبر وارد کنید.');
    }
    if (task.instant) {
      const granted = await grantPrizeToUser(db, {
        userId: input.userId,
        prize: task.prize,
        rewardUsd: task.rewardUsd,
        sourceTitleFa: task.title.fa,
        sourceTitleEn: task.title.en,
        referenceKey: `task:${input.userId}:${task.id}`,
        edition: input.edition,
      });
      await db.execute(sql`
        INSERT INTO "vigas"."shop_task_submissions" (
          "id", "user_id", "task_id", "quest_id", "status", "submitted_email", "grant_code", "reviewed_by", "updated_at"
        ) VALUES (
          ${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'done', ${cleanEmail}, ${granted.grantCode ?? null}, 'auto_partner', now()
        )
        ON CONFLICT ("user_id", "task_id") DO UPDATE SET
          "status" = 'done',
          "submitted_email" = EXCLUDED."submitted_email",
          "grant_code" = EXCLUDED."grant_code",
          "reviewed_by" = 'auto_partner',
          "updated_at" = now()
      `);
      return { status: 'done', grantCode: granted.grantCode, grantOrderId: granted.grantOrderId };
    }

    // Queue for manual admin review
    await db.execute(sql`
      INSERT INTO "vigas"."shop_task_submissions" (
        "id", "user_id", "task_id", "quest_id", "status", "submitted_email", "updated_at"
      ) VALUES (
        ${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'review', ${cleanEmail}, now()
      )
      ON CONFLICT ("user_id", "task_id") DO UPDATE SET
        "status" = 'review',
        "submitted_email" = EXCLUDED."submitted_email",
        "updated_at" = now()
    `);
    return {
      status: 'review',
      messageFa: 'ایمیل شما ثبت شد و در صف بررسی تیم ویگاس قرار گرفت (حداکثر ۲۴ ساعت).',
      messageEn: 'Email submitted! Your sign-up is in review with our partner (up to 24h).',
    };
  }

  // Channel / group / follow / invite check
  if ((task.kind === 'channel' || task.kind === 'group') && input.botVerified === false) {
    await db.execute(sql`
      INSERT INTO "vigas"."shop_task_submissions" ("id", "user_id", "task_id", "quest_id", "status", "updated_at")
      VALUES (${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'failed', now())
      ON CONFLICT ("user_id", "task_id") DO UPDATE SET "status" = 'failed', "updated_at" = now()
    `);
    return {
      status: 'failed',
      messageFa: 'هنوز عضویت شما در کانال/گروه دیده نشد. ابتدا وارد شوید و دوباره بررسی کنید.',
      messageEn: "We didn't see your membership yet. Open the link, join, and tap verify again.",
    };
  }

  // Require user to have clicked start first (unless bot actively confirmed)
  if (!existing && !input.botVerified && (task.kind === 'channel' || task.kind === 'group' || task.kind === 'follow')) {
    await db.execute(sql`
      INSERT INTO "vigas"."shop_task_submissions" ("id", "user_id", "task_id", "quest_id", "status", "updated_at")
      VALUES (${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'failed', now())
      ON CONFLICT ("user_id", "task_id") DO UPDATE SET "status" = 'failed', "updated_at" = now()
    `);
    return {
      status: 'failed',
      messageFa: 'لطفاً ابتدا دکمه مرحله ۱ را باز کنید و عضو شوید، سپس بررسی را بزنید.',
      messageEn: 'Please open step 1 first, then tap verify.',
    };
  }

  const granted = await grantPrizeToUser(db, {
    userId: input.userId,
    prize: task.prize,
    rewardUsd: task.rewardUsd,
    sourceTitleFa: task.title.fa,
    sourceTitleEn: task.title.en,
    referenceKey: `task:${input.userId}:${task.id}`,
    edition: input.edition,
  });

  await db.execute(sql`
    INSERT INTO "vigas"."shop_task_submissions" (
      "id", "user_id", "task_id", "quest_id", "status", "grant_code", "reviewed_by", "updated_at"
    ) VALUES (
      ${randomId('tsub')}, ${input.userId}, ${task.id}, ${questId}, 'done', ${granted.grantCode ?? null}, 'bot_verify', now()
    )
    ON CONFLICT ("user_id", "task_id") DO UPDATE SET
      "status" = 'done',
      "grant_code" = EXCLUDED."grant_code",
      "reviewed_by" = 'bot_verify',
      "updated_at" = now()
  `);

  return { status: 'done', grantCode: granted.grantCode, grantOrderId: granted.grantOrderId };
}

export async function performShopDailyCheckin(
  db: Db,
  input: { userId: string; edition: ShopEdition },
): Promise<{ checkedToday: boolean; checkinDays: number; rewardUsd: number; rewardIrt: number }> {
  await ensureShopEngagementTables(db);
  const settings = await getShopSettings(db);
  const today = utcDayKey();

  const uRows = await db.execute<{ streak_days: number; last_checkin_day: string | null }>(
    sql`SELECT "streak_days", "last_checkin_day" FROM "vigas"."shop_users" WHERE "id" = ${input.userId} LIMIT 1`,
  );
  const u = uRows[0];
  if (!u) throw new AdminInputError('کاربر یافت نشد.');
  if (u.last_checkin_day === today) {
    return { checkedToday: true, checkinDays: Math.min(7, Number(u.streak_days || 1)), rewardUsd: 0, rewardIrt: 0 };
  }

  const nextDay = (Number(u.streak_days || 0) % 7) + 1;
  const rewardUsd = nextDay === 7 ? 0.3 : 0.1;
  const rewardUsdMicros = Math.round(rewardUsd * 1_000_000);
  const rewardIrt = Math.round((rewardUsd * settings.usdToIrtRate) / 1000) * 1000;

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE "vigas"."shop_users"
      SET "streak_days" = ${nextDay}, "last_checkin_day" = ${today}, "updated_at" = now()
      WHERE "id" = ${input.userId}
    `);
    await tx.execute(sql`
      UPDATE "vigas"."shop_wallets"
      SET "bonus_irt" = "bonus_irt" + ${rewardIrt}, "bonus_usd_micros" = "bonus_usd_micros" + ${rewardUsdMicros}, "updated_at" = now()
      WHERE "user_id" = ${input.userId}
    `);
    await tx.execute(sql`
      INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
      VALUES (
        ${randomId('wtx')}, ${input.userId}, ${input.edition === 'fa' ? 'irt' : 'usd'}, 'bonus', 'daily_checkin',
        ${input.edition === 'fa' ? rewardIrt : rewardUsdMicros},
        ${`حضور روزانه · روز ${nextDay}`}, ${`Daily check-in · Day ${nextDay}`},
        ${`checkin:${input.userId}:${today}`}
      ) ON CONFLICT ("reference") DO NOTHING
    `);
  });

  return { checkedToday: true, checkinDays: nextDay, rewardUsd, rewardIrt };
}

export async function performShopQuestAction(
  db: Db,
  input: { userId: string; questId: string; action: 'open' | 'claim'; edition: ShopEdition },
): Promise<{ status: 'open' | 'claimed'; grantCode?: string; grantOrderId?: string }> {
  await ensureShopEngagementTables(db);
  const qRows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_quests" WHERE "id" = ${input.questId} LIMIT 1`,
  );
  const qr = qRows[0];
  const quest: ShopQuestDef | undefined = qr
    ? {
        id: String(qr.id),
        title: bi(String(qr.title_en), String(qr.title_fa)),
        desc: bi(String(qr.desc_en ?? ''), String(qr.desc_fa ?? '')),
        theme: String(qr.theme ?? ''),
        ...(String(qr.image_url ?? '').trim() ? { imageUrl: String(qr.image_url).trim() } : {}),
        lockedBy: qr.locked_by ? String(qr.locked_by) : undefined,
        ends: bi(String(qr.ends_en ?? ''), String(qr.ends_fa ?? '')),
        tag: qr.tag_en ? bi(String(qr.tag_en), String(qr.tag_fa ?? qr.tag_en)) : undefined,
        valueUsd: Number(qr.value_usd ?? 20),
        prize: (typeof qr.prize_json === 'string' ? JSON.parse(qr.prize_json) : qr.prize_json) as ShopPrizeSpec,
        tasks: (typeof qr.tasks_json === 'string' ? JSON.parse(qr.tasks_json) : qr.tasks_json) as ShopFigmaTaskDef[],
        enabled: Boolean(qr.enabled),
      }
    : SHOP_SEED_QUESTS.find((q) => q.id === input.questId);
  if (!quest) throw new AdminInputError('باکس مورد نظر یافت نشد.');

  if (quest.lockedBy) {
    const depRows = await db.execute<{ status: string }>(
      sql`SELECT "status" FROM "vigas"."shop_user_quests" WHERE "user_id" = ${input.userId} AND "quest_id" = ${quest.lockedBy} LIMIT 1`,
    );
    if (depRows[0]?.status !== 'claimed') {
      throw new AdminInputError('ابتدا باید باکس پیش‌نیاز را تکمیل و دریافت کنید.');
    }
  }

  if (input.action === 'open') {
    await db.execute(sql`
      INSERT INTO "vigas"."shop_user_quests" ("user_id", "quest_id", "status", "updated_at")
      VALUES (${input.userId}, ${quest.id}, 'open', now())
      ON CONFLICT ("user_id", "quest_id") DO UPDATE SET
        "status" = CASE WHEN "vigas"."shop_user_quests"."status" = 'claimed' THEN 'claimed' ELSE 'open' END,
        "updated_at" = now()
    `);
    return { status: 'open' };
  }

  // action === 'claim'
  const existingRows = await db.execute<{ status: string; grant_code: string | null; grant_order_id: string | null }>(
    sql`SELECT "status", "grant_code", "grant_order_id" FROM "vigas"."shop_user_quests" WHERE "user_id" = ${input.userId} AND "quest_id" = ${quest.id} LIMIT 1`,
  );
  if (existingRows[0]?.status === 'claimed') {
    return {
      status: 'claimed',
      grantCode: existingRows[0].grant_code ?? undefined,
      grantOrderId: existingRows[0].grant_order_id ?? undefined,
    };
  }

  // Verify all sub-tasks are done
  const subRows = await db.execute<{ task_id: string; status: string }>(
    sql`SELECT "task_id", "status" FROM "vigas"."shop_task_submissions" WHERE "user_id" = ${input.userId} AND "quest_id" = ${quest.id}`,
  );
  const doneSet = new Set(subRows.filter((r) => r.status === 'done').map((r) => r.task_id));
  const remaining = quest.tasks.filter((t) => !doneSet.has(t.id));
  if (remaining.length > 0) {
    throw new AdminInputError(`هنوز ${remaining.length} تسک داخل این باکس باقی مانده است.`);
  }

  const granted = await grantPrizeToUser(db, {
    userId: input.userId,
    prize: quest.prize,
    rewardUsd: quest.valueUsd,
    sourceTitleFa: quest.title.fa,
    sourceTitleEn: quest.title.en,
    referenceKey: `quest:${input.userId}:${quest.id}`,
    edition: input.edition,
  });

  await db.execute(sql`
    INSERT INTO "vigas"."shop_user_quests" ("user_id", "quest_id", "status", "grant_code", "grant_order_id", "updated_at")
    VALUES (${input.userId}, ${quest.id}, 'claimed', ${granted.grantCode ?? null}, ${granted.grantOrderId ?? null}, now())
    ON CONFLICT ("user_id", "quest_id") DO UPDATE SET
      "status" = 'claimed',
      "grant_code" = EXCLUDED."grant_code",
      "grant_order_id" = EXCLUDED."grant_order_id",
      "updated_at" = now()
  `);

  return { status: 'claimed', grantCode: granted.grantCode, grantOrderId: granted.grantOrderId };
}

export async function redeemShopGiftCode(
  db: Db,
  input: { userId: string; code: string; edition: ShopEdition },
): Promise<{ code: string; amountUsd: number; amountIrt: number }> {
  await ensureShopEngagementTables(db);
  const clean = input.code.trim().toUpperCase();
  if (clean.length < 3) throw new AdminInputError('کد هدیه معتبر نیست.');

  const rows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_gift_codes" WHERE "code" = ${clean} AND "enabled" = true LIMIT 1`,
  );
  const g = rows[0];
  if (!g) throw new AdminInputError('این کد هدیه یافت نشد یا منقضی شده است.');
  if (g.max_uses != null && Number(g.used_count ?? 0) >= Number(g.max_uses)) {
    throw new AdminInputError('ظرفیت استفاده از این کد هدیه تکمیل شده است.');
  }

  const already = await db.execute<{ code: string }>(
    sql`SELECT "code" FROM "vigas"."shop_gift_redemptions" WHERE "code" = ${clean} AND "user_id" = ${input.userId} LIMIT 1`,
  );
  if (already.length > 0) throw new AdminInputError('شما قبلاً از این کد هدیه استفاده کرده‌اید.');

  const settings = await getShopSettings(db);
  const amountUsdMicros = Number(g.amount_usd_micros ?? 0);
  const amountUsd = amountUsdMicros / 1_000_000;
  const amountIrt =
    Number(g.amount_irt ?? 0) > 0
      ? Number(g.amount_irt)
      : Math.round((amountUsd * settings.usdToIrtRate) / 1000) * 1000;

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      INSERT INTO "vigas"."shop_gift_redemptions" ("code", "user_id") VALUES (${clean}, ${input.userId})
    `);
    await tx.execute(sql`
      UPDATE "vigas"."shop_gift_codes" SET "used_count" = "used_count" + 1 WHERE "code" = ${clean}
    `);
    await tx.execute(sql`
      UPDATE "vigas"."shop_wallets"
      SET "cash_irt" = "cash_irt" + ${amountIrt}, "cash_usd_micros" = "cash_usd_micros" + ${amountUsdMicros}, "updated_at" = now()
      WHERE "user_id" = ${input.userId}
    `);
    await tx.execute(sql`
      INSERT INTO "vigas"."shop_wallet_tx" ("id", "user_id", "currency", "bucket", "kind", "amount", "title_fa", "title_en", "reference")
      VALUES (
        ${randomId('wtx')}, ${input.userId}, ${input.edition === 'fa' ? 'irt' : 'usd'}, 'cash', 'gift_redeem',
        ${input.edition === 'fa' ? amountIrt : amountUsdMicros},
        ${`کد هدیه ${clean}`}, ${`Gift code ${clean}`}, ${`gift:${clean}:${input.userId}`}
      ) ON CONFLICT ("reference") DO NOTHING
    `);
  });

  return { code: clean, amountUsd, amountIrt };
}

export async function validateUserCouponCode(
  db: Db,
  input: { userId: string; code: string; categorySlug?: string | null },
): Promise<{ valid: boolean; percentOff: number; couponId?: string; reason?: string }> {
  await ensureShopEngagementTables(db);
  const clean = input.code.trim().toUpperCase();
  if (!clean) return { valid: false, percentOff: 0, reason: 'کد تخفیف خالی است.' };

  const rows = await db.execute<Record<string, unknown>>(
    sql`SELECT * FROM "vigas"."shop_user_coupons" WHERE "user_id" = ${input.userId} AND UPPER("code") = ${clean} AND "used" = false LIMIT 1`,
  );
  const c = rows[0];
  if (!c) return { valid: false, percentOff: 0, reason: 'کد تخفیف یافت نشد یا استفاده شده است.' };
  const cat = c.cat ? String(c.cat) : null;
  if (cat && input.categorySlug && cat !== input.categorySlug) {
    return { valid: false, percentOff: 0, reason: 'این کد فقط روی دسته‌بندی مشخص‌شده قابل استفاده است.' };
  }
  return { valid: true, percentOff: Number(c.percent_off ?? 0), couponId: String(c.id) };
}

export async function markUserCouponUsed(db: Db, userId: string, code: string, orderId: string): Promise<void> {
  await ensureShopEngagementTables(db);
  await db.execute(sql`
    UPDATE "vigas"."shop_user_coupons"
    SET "used" = true, "used_order_id" = ${orderId}
    WHERE "user_id" = ${userId} AND UPPER("code") = ${code.trim().toUpperCase()} AND "used" = false
  `);
}

// ── Admin Control Plane for Quests, Task Review Queue & Gift Codes ──────────

export async function adminGetEngagementOverview(db: Db): Promise<{
  taskSubmissions: ShopTaskSubmissionView[];
  quests: ShopQuestDef[];
  giftCodes: ShopGiftCodeView[];
}> {
  await ensureShopEngagementTables(db);
  const [subRows, questRows, giftRows, dbTaskRows] = await Promise.all([
    db.execute<Record<string, unknown>>(sql`
      SELECT s.*, u."first_name", u."tg_username", u."email" AS user_email
      FROM "vigas"."shop_task_submissions" s
      LEFT JOIN "vigas"."shop_users" u ON u."id" = s."user_id"
      ORDER BY CASE WHEN s."status" = 'review' THEN 0 ELSE 1 END, s."updated_at" DESC
      LIMIT 100
    `),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_quests" ORDER BY "sort_order" ASC`),
    db.execute<Record<string, unknown>>(sql`SELECT * FROM "vigas"."shop_gift_codes" ORDER BY "created_at" DESC`),
    db.execute<{ id: string; title_fa: string; title_en: string }>(sql`SELECT "id", "title_fa", "title_en" FROM "vigas"."shop_tasks"`),
  ]);

  const dbTaskTitles = new Map(dbTaskRows.map((r) => [r.id, { fa: r.title_fa, en: r.title_en }]));

  const taskSubmissions: ShopTaskSubmissionView[] = subRows.map((r) => {
    const taskId = String(r.task_id);
    const dbTitle = dbTaskTitles.get(taskId);
    const found = findFigmaTaskById(taskId);
    return {
      id: String(r.id),
      userId: String(r.user_id),
      userDisplay: String(r.tg_username ? `@${r.tg_username}` : r.first_name || r.user_email || r.user_id),
      taskId,
      taskTitleFa: dbTitle?.fa ?? found?.task.title.fa ?? taskId,
      taskTitleEn: dbTitle?.en ?? found?.task.title.en ?? taskId,
      questId: r.quest_id ? String(r.quest_id) : null,
      status: String(r.status) as ShopFigmaTaskStatus,
      submittedEmail: r.submitted_email ? String(r.submitted_email) : null,
      note: r.note ? String(r.note) : null,
      grantCode: r.grant_code ? String(r.grant_code) : null,
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
      updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : new Date().toISOString(),
    };
  });

  const quests: ShopQuestDef[] = questRows.map((r) => ({
    id: String(r.id),
    title: bi(String(r.title_en), String(r.title_fa)),
    desc: bi(String(r.desc_en ?? ''), String(r.desc_fa ?? '')),
    theme: String(r.theme ?? ''),
    ...(String(r.image_url ?? '').trim() ? { imageUrl: String(r.image_url).trim() } : {}),
    lockedBy: r.locked_by ? String(r.locked_by) : undefined,
    ends: bi(String(r.ends_en ?? ''), String(r.ends_fa ?? '')),
    tag: r.tag_en ? bi(String(r.tag_en), String(r.tag_fa ?? r.tag_en)) : undefined,
    valueUsd: Number(r.value_usd ?? 20),
    prize: (typeof r.prize_json === 'string' ? JSON.parse(r.prize_json) : r.prize_json) as ShopPrizeSpec,
    tasks: (typeof r.tasks_json === 'string' ? JSON.parse(r.tasks_json) : r.tasks_json) as ShopFigmaTaskDef[],
    enabled: Boolean(r.enabled),
  }));

  const giftCodes: ShopGiftCodeView[] = giftRows.map((r) => ({
    code: String(r.code),
    amountUsdMicros: Number(r.amount_usd_micros ?? 0),
    amountIrt: Number(r.amount_irt ?? 0),
    maxUses: r.max_uses != null ? Number(r.max_uses) : null,
    usedCount: Number(r.used_count ?? 0),
    enabled: Boolean(r.enabled),
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
  }));

  return { taskSubmissions, quests, giftCodes };
}

export async function adminReviewTaskSubmission(
  db: Db,
  input: { submissionId: string; decision: 'approve' | 'reject'; adminEmail: string; note?: string },
): Promise<{ status: ShopFigmaTaskStatus; grantCode?: string }> {
  await ensureShopEngagementTables(db);
  const rows = await db.execute<{ id: string; user_id: string; task_id: string; status: string }>(
    sql`SELECT "id", "user_id", "task_id", "status" FROM "vigas"."shop_task_submissions" WHERE "id" = ${input.submissionId} LIMIT 1`,
  );
  const sub = rows[0];
  if (!sub) throw new AdminInputError('درخواست بررسی تسک یافت نشد.');

  if (input.decision === 'reject') {
    await db.execute(sql`
      UPDATE "vigas"."shop_task_submissions"
      SET "status" = 'failed', "note" = ${input.note ?? 'تایید نشد'}, "reviewed_by" = ${input.adminEmail}, "updated_at" = now()
      WHERE "id" = ${sub.id}
    `);
    return { status: 'failed' };
  }

  const found = await findFigmaTaskInDb(db, sub.task_id);
  const granted = found
    ? await grantPrizeToUser(db, {
        userId: sub.user_id,
        prize: found.task.prize,
        rewardUsd: found.task.rewardUsd,
        sourceTitleFa: found.task.title.fa,
        sourceTitleEn: found.task.title.en,
        referenceKey: `task:${sub.user_id}:${sub.task_id}`,
        edition: 'fa',
      })
    : {};

  await db.execute(sql`
    UPDATE "vigas"."shop_task_submissions"
    SET "status" = 'done', "note" = ${input.note ?? 'تایید شد'}, "grant_code" = ${granted.grantCode ?? null}, "reviewed_by" = ${input.adminEmail}, "updated_at" = now()
    WHERE "id" = ${sub.id}
  `);
  return { status: 'done', grantCode: granted.grantCode };
}

export async function adminSaveShopGiftCode(
  db: Db,
  input: { code: string; amountUsd: number; maxUses?: number | null; enabled?: boolean },
): Promise<{ code: string }> {
  await ensureShopEngagementTables(db);
  const clean = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 3) throw new AdminInputError('کد هدیه باید حداقل ۳ کاراکتر باشد.');
  const micros = Math.max(100_000, Math.round(Number(input.amountUsd) * 1_000_000));
  await db.execute(sql`
    INSERT INTO "vigas"."shop_gift_codes" ("code", "amount_usd_micros", "amount_irt", "max_uses", "enabled")
    VALUES (${clean}, ${micros}, 0, ${input.maxUses && input.maxUses > 0 ? Math.round(input.maxUses) : null}, ${input.enabled !== false})
    ON CONFLICT ("code") DO UPDATE SET
      "amount_usd_micros" = EXCLUDED."amount_usd_micros",
      "max_uses" = EXCLUDED."max_uses",
      "enabled" = EXCLUDED."enabled"
  `);
  return { code: clean };
}

export async function adminDeleteShopGiftCode(db: Db, code: string): Promise<void> {
  await ensureShopEngagementTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_gift_codes" WHERE "code" = ${code.trim().toUpperCase()}`);
}

export async function adminToggleShopQuest(db: Db, input: { id: string; enabled: boolean }): Promise<void> {
  await ensureShopEngagementTables(db);
  await db.execute(sql`UPDATE "vigas"."shop_quests" SET "enabled" = ${input.enabled}, "updated_at" = now() WHERE "id" = ${input.id}`);
}

export async function adminSaveShopQuest(
  db: Db,
  raw: {
    id: string;
    titleFa: string;
    titleEn?: string;
    descFa?: string;
    descEn?: string;
    theme?: string;
    imageUrl?: string;
    lockedBy?: string | null;
    endsFa?: string;
    endsEn?: string;
    tagFa?: string | null;
    tagEn?: string | null;
    valueUsd: number;
    prize: ShopPrizeSpec;
    tasks: ShopFigmaTaskDef[];
    sortOrder?: number;
    enabled?: boolean;
  },
): Promise<{ id: string }> {
  await ensureShopEngagementTables(db);
  const id = String(raw.id ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');
  if (id.length < 2) throw new AdminInputError('شناسه باکس جایزه معتبر نیست.');

  await db.execute(sql`
    INSERT INTO "vigas"."shop_quests" (
      "id", "title_fa", "title_en", "desc_fa", "desc_en", "theme", "image_url",
      "locked_by", "ends_fa", "ends_en", "tag_fa", "tag_en", "value_usd",
      "prize_json", "tasks_json", "sort_order", "enabled", "updated_at"
    ) VALUES (
      ${id}, ${raw.titleFa.trim()}, ${(raw.titleEn || raw.titleFa).trim()},
      ${raw.descFa ?? ''}, ${raw.descEn ?? raw.descFa ?? ''},
      ${raw.theme || 'linear-gradient(140deg,#3a1608 0%,#ff5b1f 60%,#ffb27a 100%)'},
      ${raw.imageUrl ?? ''},
      ${raw.lockedBy?.trim() || null},
      ${raw.endsFa || '۷ روز باقی‌مانده'}, ${raw.endsEn || '7 days left'},
      ${raw.tagFa?.trim() || null}, ${raw.tagEn?.trim() || raw.tagFa?.trim() || null},
      ${Math.max(0, Number(raw.valueUsd ?? 10))},
      ${JSON.stringify(raw.prize ?? { type: 'cash' })}::jsonb,
      ${JSON.stringify(Array.isArray(raw.tasks) ? raw.tasks : [])}::jsonb,
      ${Number(raw.sortOrder ?? 100)}, ${raw.enabled !== false}, now()
    )
    ON CONFLICT ("id") DO UPDATE SET
      "title_fa" = EXCLUDED."title_fa",
      "title_en" = EXCLUDED."title_en",
      "desc_fa" = EXCLUDED."desc_fa",
      "desc_en" = EXCLUDED."desc_en",
      "theme" = EXCLUDED."theme",
      "image_url" = EXCLUDED."image_url",
      "locked_by" = EXCLUDED."locked_by",
      "ends_fa" = EXCLUDED."ends_fa",
      "ends_en" = EXCLUDED."ends_en",
      "tag_fa" = EXCLUDED."tag_fa",
      "tag_en" = EXCLUDED."tag_en",
      "value_usd" = EXCLUDED."value_usd",
      "prize_json" = EXCLUDED."prize_json",
      "tasks_json" = EXCLUDED."tasks_json",
      "sort_order" = EXCLUDED."sort_order",
      "enabled" = EXCLUDED."enabled",
      "updated_at" = now()
  `);
  return { id };
}

export async function adminDeleteShopQuest(db: Db, id: string): Promise<void> {
  await ensureShopEngagementTables(db);
  await db.execute(sql`DELETE FROM "vigas"."shop_quests" WHERE "id" = ${id.trim()}`);
}
