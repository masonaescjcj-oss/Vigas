# Vigas

The project owner writes in Persian (Farsi). Reply in Persian. Keep code, identifiers and commit messages in English.

## What Vigas is

One brand on three surfaces, sharing one backend and one user account:

- **Website**: public pages. SEO matters here.
- **Web app**: the logged-in experience in the browser.
- **Android app**

## Product pillars

Status of each pillar as built today is in `docs/PLAN.md`; the list below is the intent.

1. **API gateway**: sell access to many AI models' APIs, exactly like OpenRouter. One OpenAI-compatible endpoint, prepaid credits, API keys, per-token prices, and routing/fallback across providers.
2. **AI leaderboard**: public rankings of AI models and agents, built from real sessions and blind Arena votes.
3. **AI news**: AI news and analysis. Its main job is SEO and organic traffic.
4. **Tools directory**: new, trending and well-known AI tools. Serves SEO and content.
5. **RetroBuild**: will be merged with https://retrobuild.space/ — an agent that builds an app from a description, with a checkpoint per step, billed to the user's Vigas credits.
6. **Vigas Chat**: the built-in chatbot. Its Arena mode (two hidden models, user votes) feeds the leaderboard.
7. **Vigas Store**: a digital-goods shop (web and Telegram Mini App) with its own wallet, orders, tasks and admin.

Not wired in today: Arena (only the DB tables and queries remain, so the leaderboard shows a seeded arena.ai snapshot) and the RetroBuild page (`apps/chat` holds an app builder, "Retro Code Pro").

## Architecture

pnpm + Turborepo monorepo (`node-linker=hoisted` for React Native). Roadmap and status: `docs/PLAN.md` (Persian).

| Path | What |
|---|---|
| `apps/web` | Next.js 16 website + web app, the store, the admin panel, the app API (`/api/app/*`, `/api/auth/*`) used by Android, and a second OpenAI-compatible API (`/api/v1/*`, also served as `/v1/*`). Read `apps/web/AGENTS.md` before changing it: Next 16 differs from older versions. |
| `apps/mobile` | Expo SDK 58 / React Native Android app (expo-router, `src/app`). Read `apps/mobile/AGENTS.md`; install packages with `npx expo install`. |
| `apps/gateway` | Hono OpenAI-compatible gateway (`/v1/models`, `/v1/chat/completions`, Anthropic-style `/v1/messages`, `/v1/credits`). Vigas' own apps call it with `INTERNAL_SERVICE_TOKEN` + `X-Vigas-Account` + `X-Vigas-Source`. |
| `apps/chat` | Separate Expo (SDK 51) app builder, "Retro Code Pro", with its own Supabase functions and migrations. Not in the pnpm workspace: use `pnpm chat:install`, `chat:typecheck`, `chat:test`. `pnpm chat:build` overwrites `apps/web/public/{_expo,assets,chat-shell.html}`, which the native `/chat` page no longer uses. |
| `content/articles` | Markdown articles merged with the database ones (see its README). |
| `packages/core` | Pure TS shared by all: money (integer micro-dollars), routing/fallback, Bradley–Terry + Pareto, OpenAI request schema, app API types (`app-api.ts`), seed data. `@vigas/core/server` is Node-only crypto (keys, passwords, sessions). |
| `packages/db` | Drizzle schema, migrations (`drizzle/`), queries, seed, leaderboard job. Server-only. |
| `packages/tokens` | Design tokens (Graphite palette, fonts, org colors). |
| `packages/api-client` | Typed client for the app API (Android + web client components). |
| `design/premium` | Approved design canvas sources (`*.dc.html`), one file per screen. `design/vigas_v2.html` is the older v2 prototype. |

### Two request paths to the models

`apps/gateway` and the router built into the web app (`apps/web/src/lib/dynamic-router.ts`) both serve completions. Check both when changing pricing, routing, providers or billing.

| Caller | Route | Served by | Billing |
|---|---|---|---|
| Developers' API keys | gateway `/v1/*` | gateway, real streaming | ledger |
| Developers' API keys | web `/v1/*` | web router; the reply is chunked only after it is complete | ledger |
| Android chat | `/api/app/chat` | gateway if configured, else web router | ledger |
| Web `/chat` | `/api/app/chat-ask` | web router, no streaming | ledger (`lib/billing-account.ts` resolves the account) |

Upstream providers, keys, models and prices are editable at `/admin/providers` and `/admin/models` (stored in Postgres, keys encrypted with `UPSTREAM_KEYS_SECRET`), with env variables as fallback.

### Sign-in

Web and Android sign in through **Supabase Auth** (email, Google, OTP, password reset). `/api/auth/exchange` turns a verified Supabase token into a Vigas session in our Postgres. `/api/auth/login` and `/signup` (own scrypt passwords) still exist. Admin access: `users.role = 'admin'`, `ADMIN_EMAILS`, or the default list in `apps/web/src/lib/admin.ts`. `apps/web/src/app/api/fn/[name]` proxies a few Supabase Edge Functions.

### Vigas Store

- Pages: `/shop` (web, also the `shop.*` subdomain) and `/tg-shop` (Telegram Mini App); APIs under `/api/shop/*`, bot webhook `/api/telegram/shop-webhook`, admin `/admin/shop`.
- Its users and wallets (`shop_users`, `shop_wallets`: toman and USD) are separate from API credits. Two editions, `fa` and `en`.
- Payments: wallet, AvexPay, OxaPay, card-to-card, Telegram Stars. Supplier: ProdSeller (`lib/prodseller.ts`). `/api/cron/shop-sync` needs an external scheduler.
- Data layer: `packages/db/src/shop.ts` and `shop-engagement.ts` (quests, task review, coupons, gift codes) in raw SQL.
- `components/shop/vigas-store.css` is generated: edit `vigas-store.tw.css`, then `pnpm --filter @vigas/web shop:css`.

### Languages and public data

- English is canonical; Persian is `/fa`, `/news/fa`, and `/fa-app/*`, which `apps/web/src/proxy.ts` rewrites to when the `vg_lang=fa` cookie is set.
- Without `DATABASE_URL`, or when a query throws, public pages fall back to built-in seed data (`lib/data.ts`, `lib/preview.ts`). A broken query therefore looks like stale content, not an error.

Workspace packages export TypeScript source (no build step); the gateway bundles them with tsup, Next transpiles them.

## Commands

- Local DB: `pnpm db:up` (Postgres 16 on port 5433, data in `.pgdata`, no Docker), then `pnpm db:migrate && pnpm db:seed`. Demo login `demo@vigas.ai` / `vigas-demo-2026`.
- `pnpm dev`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Tests need Postgres: db tests use `vigas_test`, gateway tests create `vigas_gateway_test`. Each run drops the `vigas` schema in its test database, so never point the `TEST_*` URLs at real data.
- All tables live in the Postgres schema `vigas`. Core schema change: edit `packages/db/src/schema.ts`, run `pnpm db:generate`, commit the SQL in `packages/db/drizzle/`, **and** mirror it in `packages/db/src/bootstrap.ts` (the DDL used on serverless). Store tables are only in `shop.ts` / `shop-engagement.ts`.
- In raw SQL, qualify table names (interpolate the drizzle table, `from ${toolVotes} tv`, or write `"vigas"."tool_votes"`). Locally unqualified names work because the DB user is named `vigas`; in production they may not. Tests connect with `search_path=public` to catch this.
- New API key: `pnpm --filter @vigas/db create-key <email> [name]`.
- News pipeline: `pnpm --filter @vigas/db ingest-news` (feeds in `NEWS_FEEDS`; drafting needs `NEWS_DRAFT_ACCOUNT_ID` + `INTERNAL_SERVICE_TOKEN`).
- Admin UI at `/admin` for users with `role = 'admin'`. The "Sign in with Vigas" consent page is `/auth` (see `docs/SIGN-IN-WITH-VIGAS.md`).
- CI (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main`. The default branch is not `main`, so it does not run on direct pushes.
- Other test databases: `vigas_admin_test` and `vigas_news_test` (db package), created and reset by their tests.
- Web typecheck is `next typegen && tsc --noEmit`. Pages that read the session must `await connection()` before using the time (see `apps/web/src/lib/auth.ts`).

## Rules of thumb

- API money is always integer micro-dollars; never floats in the ledger. The store also keeps integer toman amounts. Reserve with `reserveCredits`, settle with `settleUsage`.
- API keys and session tokens are stored only as SHA-256 hashes.
- Content pages must stay server-rendered with metadata and JSON-LD (SEO).
- Seeded news is demo content from the prototype and must be replaced before launch. Seeded `upstream_model` names are placeholders.
