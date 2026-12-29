# Vigas

The project owner writes in Persian (Farsi). Reply in Persian. Keep code, identifiers and commit messages in English.

## What Vigas is

One brand on three surfaces, sharing one backend and one user account:

- **Website**: public pages. SEO matters here.
- **Web app**: the logged-in experience in the browser.
- **Android app**

## Product pillars

1. **API gateway**: sell access to many AI models' APIs, exactly like OpenRouter. One OpenAI-compatible endpoint, prepaid credits, API keys, per-token prices, and routing/fallback across providers.
2. **AI leaderboard**: public rankings of AI models and agents, built from real sessions and blind Arena votes.
3. **AI news**: AI news and analysis. Its main job is SEO and organic traffic.
4. **Tools directory**: new, trending and well-known AI tools. Serves SEO and content.
5. **RetroBuild**: will be merged with https://retrobuild.space/ — an agent that builds an app from a description, with a checkpoint per step, billed to the user's Vigas credits.
6. **Vigas Chat**: the built-in chatbot. Its Arena mode (two hidden models, user votes) feeds the leaderboard.
7. **Vigas Store**: digital products sold on `shop.vigas.app` and in the Telegram Mini App (`/tg-shop`, bot `@vigasai`). Paid in USD, IRT, Telegram Stars, crypto (OxAPay) or wallet credit. Users earn credit through tasks and quests, and can use coupons and gift codes. Orders are fulfilled automatically through the ProdSeller supplier API (`apps/web/src/lib/prodseller.ts`), with a manual review queue for tasks.

## Architecture

pnpm + Turborepo monorepo (`node-linker=hoisted` for React Native). Roadmap and status: `docs/PLAN.md` (Persian).

| Path | What |
|---|---|
| `apps/web` | Next.js 16 website + web app, and the app API (`/api/app/*`, `/api/auth/*`) used by Android. Also the Vigas Store (`/shop`, `/tg-shop`, `/api/shop/*`, `/api/telegram/shop-webhook`), the payment webhooks (`/api/webhooks/*`), a second OpenAI-compatible endpoint (`/api/v1/*`) and the dynamic in-app router (`src/lib/dynamic-router.ts`). Read `apps/web/AGENTS.md` before changing it: Next 16 differs from older versions. |
| `apps/mobile` | Expo SDK 58 / React Native Android app (expo-router, `src/app`). Read `apps/mobile/AGENTS.md`; install packages with `npx expo install`. |
| `apps/gateway` | Hono OpenAI-compatible gateway (`/v1/models`, `/v1/chat/completions`, `/v1/messages` (Anthropic format), `/v1/credits`, `/v1/key`, `/v1/auth/keys`). `apps/web/src/lib/gateway.ts` calls it with `INTERNAL_SERVICE_TOKEN` + `X-Vigas-Account` + `X-Vigas-Source`. |
| `apps/chat` | **Separate project** (Retro Code Pro / Issac): an AI coding agent with its own Expo app, Supabase backend and Deno workers. It is excluded from the pnpm workspace (`!apps/chat`) and has its own `package.json` and `package-lock.json`. Its docs are in `README.md` and `PROJECT_HANDOFF_REPORT_FA.md`. Not part of the Vigas commands below. |
| `packages/core` | Pure TS shared by all: money (integer micro-dollars), routing/fallback, Bradley–Terry + Pareto, OpenAI request schema, app API types (`app-api.ts`), seed data. `@vigas/core/server` is Node-only crypto (keys, passwords, sessions). |
| `packages/db` | Drizzle schema, migrations (`drizzle/`), queries, seed, leaderboard job. Server-only. |
| `packages/tokens` | Design tokens (Graphite palette, fonts, org colors). |
| `packages/api-client` | Typed client for the app API (Android + web client components). |
| `design/premium` | Approved design canvas sources (`*.dc.html`), one file per screen. `design/vigas_v2.html` is the older v2 prototype. |

Workspace packages export TypeScript source (no build step); the gateway bundles them with tsup, Next transpiles them.

## Commands

- Local DB: `pnpm db:up` (Postgres 16 on port 5433, data in `.pgdata`, no Docker), then `pnpm db:migrate && pnpm db:seed`. Demo login `demo@vigas.ai` / `vigas-demo-2026`.
- `pnpm dev`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Tests need Postgres: db tests use `vigas_test`, gateway tests create `vigas_gateway_test`. Each test file drops the `vigas` schema (and `public`, `drizzle`) in `beforeAll`, so a leftover database from an earlier run cannot break it. When a test checks seed counts, compare with the seed exports (`seedModels`, `seedEndpoints`, `seedTools`) rather than a hard-coded number.
- Schema change: edit `packages/db/src/schema.ts`, then `pnpm db:generate` and commit the new SQL in `packages/db/drizzle/`.
- New API key: `pnpm --filter @vigas/db create-key <email> [name]`.
- News pipeline: `pnpm --filter @vigas/db ingest-news` (feeds in `NEWS_FEEDS`; drafting needs `NEWS_DRAFT_ACCOUNT_ID` + `INTERNAL_SERVICE_TOKEN`).
- Admin UI at `/admin` for users with `role = 'admin'`. The "Sign in with Vigas" consent page is `/auth` (see `docs/SIGN-IN-WITH-VIGAS.md`).
- Other test databases: `vigas_admin_test` and `vigas_news_test` (db package), created and reset by their tests.
- Web typecheck is `next typegen && tsc --noEmit`. Pages that read the session must `await connection()` before using the time (see `apps/web/src/lib/auth.ts`).

## Rules of thumb

- Money is always integer micro-dollars; never floats in the ledger. Reserve with `reserveCredits`, settle with `settleUsage`.
- Every route that calls an upstream model follows the same steps: resolve the account, check `promoScopeError` (the welcome credit's model rule), reserve, call, settle. The gateway (`apps/gateway/src/chat.ts`, `messages.ts`) and the web routes (`/api/app/chat`, `/api/app/chat-ask`, `/api/v1/chat/completions`) all do this. A new route must do it too.
- Balances live only in Postgres. Never keep money in a cookie or in the client. Web routes resolve the billing account with `resolveWebAccount` (`apps/web/src/lib/web-account.ts`): a Postgres session first, or a Supabase user, which gets a Postgres account with the welcome credit granted once.
- Welcome (promo) credit: until an account's first top-up, it may only be spent on `PROMO_ONLY_MODEL_PREFIXES` models (production default: `you/`, `google/gemini-4-hydrogen`). The parser is shared in `packages/core/src/promo.ts`.
- Shop tables (`vigas.shop_*`) and upstream provider tables are created at runtime by idempotent DDL (`ensureShopTables` in `packages/db/src/shop.ts`, `ensureUpstreamTables` in `packages/db/src/providers.ts`). They are not in `schema.ts` or in `drizzle/`. Changes to them go in those functions.
- API keys and session tokens are stored only as SHA-256 hashes.
- Content pages must stay server-rendered with metadata and JSON-LD (SEO).
- Tool pages have one address per language (`/tools…`, `/fa/tools…`, `toolsHref` in `apps/web/src/lib/tool-urls.ts`), linked by hreflang and both in the sitemap. Add Persian text for a new tool in `apps/web/src/lib/tools-fa.ts`; without it the Persian page is left out of the index.
- Seeded news is demo content from the prototype and must be replaced before launch. Seeded `upstream_model` names are placeholders.
