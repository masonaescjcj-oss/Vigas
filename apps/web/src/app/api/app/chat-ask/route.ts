import { NextResponse } from 'next/server';
import { z } from 'zod';
import { costMicros as computeTokenCostMicros, estimateMaxCostMicros, estimateTokens } from '@vigas/core';
import { getAccount, getDb, promoScopeError, reserveCredits, settleUsage } from '@vigas/db';
import { type ChatTurn, executeDynamicCompletion, loadDynamicRoutingState, resolveDynamicModelRoute } from '@/lib/dynamic-router';
import { serverEnv } from '@/lib/env';
import { apiError, rateLimit, readJson } from '@/lib/http';
import { clearLegacyPromoCookie, resolveWebAccount, type WebAccount } from '@/lib/web-account';

const turnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(32_000),
});

const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(32_000),
  model: z.string().trim().min(1).max(160).optional(),
  history: z.array(turnSchema).max(24).optional(),
  skills: z.array(z.string().max(64)).max(12).optional(),
});

const MAX_COMPLETION_TOKENS = 2048;
const FOLLOW_UP_MARKER = '###FOLLOWUPS###';

const SYSTEM_PROMPT = [
  'You are Vigas AI, a fast, helpful general and coding assistant.',
  'Reply in the same language the user writes in (Persian/Farsi if they write in Persian).',
  'Be clear, direct, and concise. Use fenced code blocks for code.',
  `After your answer, output the line ${FOLLOW_UP_MARKER} and then up to 3 short follow-up questions the user might ask next, one per line, no bullets or numbering.`,
].join(' ');

function splitFollowUps(raw: string): { text: string; followUps: string[] } {
  const at = raw.indexOf(FOLLOW_UP_MARKER);
  if (at === -1) return { text: raw.trim(), followUps: [] };
  const text = raw.slice(0, at).trim();
  const followUps = raw
    .slice(at + FOLLOW_UP_MARKER.length)
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length > 0 && line.length <= 120)
    .slice(0, 3);
  return { text: text || raw.trim(), followUps };
}

/**
 * Dynamic multi-provider chat endpoint used by `/chat` (web & mobile).
 * Reads live models, retail pricing (Free vs Paid), endpoints, and encrypted upstream provider pools
 * directly from Postgres (+ env fallback) so adding/editing providers, keys, models, or prices in
 * `/admin` works immediately with zero code changes or app updates.
 *
 * Billing is the same ledger as the gateway: reserve before the upstream call, settle after it.
 */
export async function POST(req: Request) {
  let account: WebAccount | null;
  try {
    account = await resolveWebAccount(req);
  } catch (err) {
    console.error('[api/app/chat-ask] account lookup failed', err);
    return apiError(503, 'database_unavailable', 'Chat is temporarily unavailable. Please try again.');
  }
  if (!account) {
    return apiError(401, 'unauthorized', 'Please sign in to chat with Vigas models.');
  }

  const limited = rateLimit(`chat-ask:${account.userId}`, 30, 60_000);
  if (limited) return limited;

  const parsed = await readJson(req, requestSchema);
  if (!parsed.ok) return parsed.res;

  const state = await loadDynamicRoutingState();
  const requestedId = (parsed.data.model ?? 'google/gemini-4-hydrogen:free').trim();
  const resolved = resolveDynamicModelRoute(requestedId, state);
  if (!resolved) {
    return apiError(404, 'model_not_found', `Model "${requestedId}" is not available.`);
  }

  const { model, candidates } = resolved;
  if (candidates.length === 0) {
    return apiError(
      503,
      'no_available_endpoint',
      `No active upstream provider key is configured for "${model.id}" yet. Configure a provider pool in Admin.`,
    );
  }

  const isFree = model.inputPerMillionMicros === 0 && model.outputPerMillionMicros === 0;
  const price = isFree
    ? { inputPerMillionMicros: 0, outputPerMillionMicros: 0 }
    : { inputPerMillionMicros: model.inputPerMillionMicros, outputPerMillionMicros: model.outputPerMillionMicros };

  const turns: ChatTurn[] = [
    ...(parsed.data.history ?? []).slice(-16),
    { role: 'user', content: parsed.data.prompt },
  ];
  const promptEstimate = turns.reduce((n, t) => n + estimateTokens(t.content) + 4, 0);
  const reserve = isFree ? 0 : estimateMaxCostMicros(price, promptEstimate, MAX_COMPLETION_TOKENS);

  const db = getDb();
  const promoBlock = await promoScopeError(db, account.accountId, [model.id], serverEnv().promoOnlyModelPrefixes, reserve);
  if (promoBlock) {
    return apiError(402, 'promo_credit_restricted', promoBlock);
  }

  const holdId = await reserveCredits(db, account.accountId, reserve);
  if (!holdId) {
    return apiError(402, 'insufficient_credits', 'Your credit balance is empty. Top up in Dashboard or switch to a Free model.');
  }

  const started = Date.now();
  let out: Awaited<ReturnType<typeof executeDynamicCompletion>>;
  try {
    out = await executeDynamicCompletion({
      model,
      candidates,
      systemPrompt: SYSTEM_PROMPT,
      turns,
      maxTokens: MAX_COMPLETION_TOKENS,
    });
  } catch (err) {
    await settleUsage(db, {
      holdId,
      accountId: account.accountId,
      apiKeyId: null,
      source: 'chat',
      modelId: model.id,
      provider: candidates[0]?.pool.slug ?? 'unknown',
      promptTokens: 0,
      completionTokens: 0,
      costMicros: 0,
      latencyMs: Date.now() - started,
      status: 'error',
      errorCode: 'upstream_error',
    }).catch((settleErr) => console.error('[api/app/chat-ask] settleUsage failed', settleErr));
    const message = err instanceof Error ? err.message : 'Model request failed.';
    return apiError(502, 'upstream_error', message);
  }

  const { text, followUps } = splitFollowUps(out.text);
  const promptTokens = out.inputTokens || promptEstimate;
  const completionTokens = out.outputTokens || estimateTokens(text);
  const billed = isFree ? 0 : computeTokenCostMicros({ promptTokens, completionTokens }, price);

  await settleUsage(db, {
    holdId,
    accountId: account.accountId,
    apiKeyId: null,
    source: 'chat',
    modelId: model.id,
    provider: out.providerSlug,
    promptTokens,
    completionTokens,
    costMicros: billed,
    latencyMs: Date.now() - started,
    status: 'ok',
  });

  const after = await getAccount(db, account.accountId);
  const res = NextResponse.json(
    {
      text,
      follow_ups: followUps,
      stored: false,
      session_id: null,
      context_turns: turns.length,
      model: model.id,
      upstream_model: out.upstreamModel,
      is_free: isFree,
      cost_micros: billed,
      balance_micros: after?.balanceMicros ?? 0,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
  clearLegacyPromoCookie(res);
  return res;
}
