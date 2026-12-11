import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { Cover, FaqItem } from '@vigas/core';

/**
 * Dedicated PostgreSQL schema for all Vigas tables so Vigas can safely share a Postgres instance
 * (e.g. Supabase projects with existing `public` / `duskyr` schemas) with zero table collisions.
 */
export const vigasSchema = pgSchema('vigas');
const vigasTable = vigasSchema.table;

const micros = (name: string) => bigint(name, { mode: 'number' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

// ── Identity ────────────────────────────────────────────────────────────────

export const users = vigasTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
  createdAt: createdAt(),
});

export const sessions = vigasTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/**
 * AI answers people flagged from the apps (Play's AI-generated content policy asks for in-app
 * reporting). Reviewed in /admin/reports. The text is kept so a report survives the chat being
 * deleted on the phone.
 */
export const contentReports = vigasTable(
  'content_reports',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    modelId: text('model_id'),
    reason: text('reason').notNull(),
    comment: text('comment'),
    prompt: text('prompt'),
    answer: text('answer').notNull(),
    status: text('status', { enum: ['open', 'reviewed', 'dismissed'] }).notNull().default('open'),
    createdAt: createdAt(),
  },
  (t) => [index('content_reports_created_idx').on(t.createdAt)],
);

// ── Billing ─────────────────────────────────────────────────────────────────

/**
 * One billing account per user for now (teams later). `balanceMicros` is the spendable balance:
 * the sum of ledger entries minus active credit holds.
 */
export const accounts = vigasTable('accounts', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  balanceMicros: micros('balance_micros').notNull().default(0),
  lifetimeTopupMicros: micros('lifetime_topup_micros').notNull().default(0),
  createdAt: createdAt(),
});

export const apiKeys = vigasTable(
  'api_keys',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keyHash: text('key_hash').notNull().unique(),
    display: text('display').notNull(),
    /** Optional spending cap per calendar month (UTC). Null = no cap beyond the account balance. */
    monthlyLimitMicros: micros('monthly_limit_micros'),
    createdAt: createdAt(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [index('api_keys_account_idx').on(t.accountId)],
);

/** Every real money movement. Positive = credit, negative = debit. */
export const ledgerEntries = vigasTable(
  'ledger_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    amountMicros: micros('amount_micros').notNull(),
    kind: text('kind', { enum: ['topup', 'usage', 'refund', 'adjustment', 'promo'] }).notNull(),
    reference: text('reference'),
    createdAt: createdAt(),
  },
  (t) => [index('ledger_account_idx').on(t.accountId, t.createdAt)],
);

/** Credits reserved while a request is in flight. Released on settle or by the cleanup job. */
export const creditHolds = vigasTable(
  'credit_holds',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    amountMicros: micros('amount_micros').notNull(),
    createdAt: createdAt(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
  },
  (t) => [index('holds_open_idx').on(t.createdAt).where(sql`${t.releasedAt} is null`)],
);

export const topups = vigasTable('topups', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  amountMicros: micros('amount_micros').notNull(),
  feeMicros: micros('fee_micros').notNull(),
  provider: text('provider').notNull(),
  providerRef: text('provider_ref'),
  status: text('status', { enum: ['pending', 'succeeded', 'failed'] }).notNull().default('pending'),
  createdAt: createdAt(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const usageEvents = vigasTable(
  'usage_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    apiKeyId: text('api_key_id').references(() => apiKeys.id, { onDelete: 'set null' }),
    source: text('source', { enum: ['api', 'chat', 'arena', 'retrobuild'] }).notNull(),
    modelId: text('model_id').notNull(),
    provider: text('provider').notNull(),
    promptTokens: integer('prompt_tokens').notNull().default(0),
    completionTokens: integer('completion_tokens').notNull().default(0),
    costMicros: micros('cost_micros').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    status: text('status', { enum: ['ok', 'error'] }).notNull(),
    errorCode: text('error_code'),
    createdAt: createdAt(),
  },
  (t) => [index('usage_account_idx').on(t.accountId, t.createdAt), index('usage_key_idx').on(t.apiKeyId, t.createdAt)],
);

/**
 * One-time codes for the "Sign in with Vigas" PKCE flow (used by RetroBuild and other apps).
 * The app exchanges a code plus its PKCE verifier for an API key on the user's account.
 */
export const oauthCodes = vigasTable('oauth_codes', {
  codeHash: text('code_hash').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  appName: text('app_name').notNull(),
  callbackUrl: text('callback_url').notNull(),
  codeChallenge: text('code_challenge').notNull(),
  challengeMethod: text('challenge_method', { enum: ['S256', 'plain'] }).notNull(),
  keyLimitMicros: micros('key_limit_micros'),
  createdAt: createdAt(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

// ── Catalogue ───────────────────────────────────────────────────────────────

export const models = vigasTable('models', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  org: text('org').notNull(),
  contextLength: integer('context_length').notNull(),
  inputPerMillionMicros: micros('input_per_million_micros').notNull(),
  outputPerMillionMicros: micros('output_per_million_micros').notNull(),
  tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
  priceChange24h: real('price_change_24h').notNull().default(0),
  auto: boolean('auto').notNull().default(false),
  description: text('description'),
  enabled: boolean('enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const modelEndpoints = vigasTable(
  'model_endpoints',
  {
    id: serial('id').primaryKey(),
    modelId: text('model_id').notNull().references(() => models.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    upstreamModel: text('upstream_model').notNull(),
    inputPerMillionMicros: micros('input_per_million_micros').notNull(),
    outputPerMillionMicros: micros('output_per_million_micros').notNull(),
    priority: integer('priority').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => [uniqueIndex('endpoint_model_provider_idx').on(t.modelId, t.provider)],
);

// ── Content ─────────────────────────────────────────────────────────────────

export const authors = vigasTable('authors', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  color: text('color').notNull(),
});

export const articles = vigasTable(
  'articles',
  {
    slug: text('slug').primaryKey(),
    title: text('title').notNull(),
    dek: text('dek').notNull(),
    category: text('category').notNull(),
    lang: text('lang', { enum: ['en', 'fa'] }).notNull().default('en'),
    flag: text('flag'),
    authorSlug: text('author_slug').notNull().references(() => authors.slug),
    status: text('status', { enum: ['draft', 'published'] }).notNull().default('published'),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    body: text('body').notNull(),
    readingMinutes: integer('reading_minutes').notNull(),
    cover: jsonb('cover').$type<Cover>().notNull(),
    faq: jsonb('faq').$type<FaqItem[]>().notNull().default([]),
    mentionedModelIds: text('mentioned_model_ids').array().notNull().default(sql`'{}'::text[]`),
    pullQuote: jsonb('pull_quote').$type<{ text: string; cite: string } | null>(),
    /** Lead image (an absolute URL, or a path under /public). */
    imageUrl: text('image_url'),
    /** For news curated from another outlet: where the story comes from. */
    sourceName: text('source_name'),
    sourceUrl: text('source_url'),
  },
  (t) => [index('articles_published_idx').on(t.status, t.publishedAt), index('articles_category_idx').on(t.category, t.publishedAt)],
);

/** RSS/Atom feeds the news pipeline watches. */
export const newsSources = vigasTable('news_sources', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  feedUrl: text('feed_url').notNull().unique(),
  enabled: boolean('enabled').notNull().default(true),
  lastFetchedAt: timestamp('last_fetched_at', { withTimezone: true }),
  createdAt: createdAt(),
});

/** Items seen in feeds. Each can become one draft article for an editor to review. */
export const newsItems = vigasTable(
  'news_items',
  {
    id: serial('id').primaryKey(),
    sourceId: integer('source_id').notNull().references(() => newsSources.id, { onDelete: 'cascade' }),
    guid: text('guid').notNull(),
    title: text('title').notNull(),
    url: text('url').notNull(),
    summary: text('summary').notNull().default(''),
    imageUrl: text('image_url'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    status: text('status', { enum: ['new', 'drafted', 'ignored', 'error'] }).notNull().default('new'),
    articleSlug: text('article_slug'),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('news_items_source_guid_idx').on(t.sourceId, t.guid), index('news_items_status_idx').on(t.status, t.createdAt)],
);

export const tools = vigasTable('tools', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  tagline: text('tagline').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  pricing: text('pricing', { enum: ['Free', 'Freemium', 'Paid'] }).notNull(),
  rating: real('rating').notNull().default(0),
  /** Votes carried over from before user voting existed; user votes are added on top. */
  baseVotes: integer('base_votes').notNull().default(0),
  color: text('color').notNull(),
  letter: text('letter').notNull(),
  imageUrl: text('image_url'),
  highlights: text('highlights').array().notNull().default(sql`'{}'::text[]`),
  url: text('url').notNull(),
  runsOnVigas: boolean('runs_on_vigas').notNull().default(false),
  isNew: boolean('is_new').notNull().default(false),
  createdAt: createdAt(),
});

export const toolVotes = vigasTable(
  'tool_votes',
  {
    toolSlug: text('tool_slug').notNull().references(() => tools.slug, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.toolSlug, t.userId] })],
);

// ── Arena & leaderboard ─────────────────────────────────────────────────────

export const arenaBattles = vigasTable(
  'arena_battles',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    category: text('category').notNull().default('overall'),
    prompt: text('prompt').notNull(),
    modelA: text('model_a').notNull(),
    modelB: text('model_b').notNull(),
    responseA: text('response_a').notNull(),
    responseB: text('response_b').notNull(),
    vote: text('vote', { enum: ['a', 'b', 'tie', 'bad'] }),
    createdAt: createdAt(),
    votedAt: timestamp('voted_at', { withTimezone: true }),
  },
  (t) => [index('battles_user_idx').on(t.userId, t.createdAt), index('battles_voted_idx').on(t.category, t.votedAt)],
);

export const leaderboardEntries = vigasTable(
  'leaderboard_entries',
  {
    category: text('category').notNull(),
    modelId: text('model_id').notNull(),
    rank: integer('rank').notNull(),
    name: text('name').notNull(),
    org: text('org').notNull(),
    winRate: real('win_rate').notNull(),
    rating: real('rating').notNull(),
    ci: real('ci').notNull(),
    costPerTaskMicros: micros('cost_per_task_micros').notNull(),
    votes: integer('votes').notNull(),
    trend: jsonb('trend').$type<number[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.category, t.modelId] })],
);

export const leaderboardMeta = vigasTable('leaderboard_meta', {
  category: text('category').primaryKey(),
  totalSessions: bigint('total_sessions', { mode: 'number' }).notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Admin-managed upstream providers & multi-key pools ──────────────────────

export const upstreamProviders = vigasTable('upstream_providers', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['openai', 'anthropic', 'gemini', 'youcom'] }).notNull().default('openai'),
  baseUrl: text('base_url').notNull(),
  keyStrategy: text('key_strategy', { enum: ['sticky', 'round_robin', 'random', 'sequential', 'least_used'] })
    .notNull()
    .default('sticky'),
  /** Null = all models allowed; otherwise list of Vigas model IDs or prefixes (e.g. `google/gemini-4-hydrogen`). */
  allowedModels: text('allowed_models').array(),
  hidden: boolean('hidden').notNull().default(true),
  publicLabel: text('public_label').notNull().default('vigas-edge'),
  enabled: boolean('enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const upstreamKeys = vigasTable(
  'upstream_keys',
  {
    id: text('id').primaryKey(),
    providerSlug: text('provider_slug')
      .notNull()
      .references(() => upstreamProviders.slug, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    /** AES-256-GCM ciphertext (`enc:v1:...`) when encryption secret is set; never sent to browsers. */
    keyCiphertext: text('key_ciphertext').notNull(),
    /** Safe masked preview shown in Admin UI (e.g. `AQ.Ab8…7hWw`). */
    keyHint: text('key_hint').notNull(),
    /** SHA-256 hash used to prevent duplicate keys in the same provider pool. */
    keyHash: text('key_hash').notNull(),
    /** Optional per-key budget cap in micro-USD (e.g. $100 = 100_000_000). */
    budgetMicros: micros('budget_micros'),
    enabled: boolean('enabled').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('upstream_keys_provider_hash_idx').on(t.providerSlug, t.keyHash),
    index('upstream_keys_provider_idx').on(t.providerSlug, t.enabled),
  ],
);
