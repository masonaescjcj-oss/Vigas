import { NextResponse } from 'next/server';
import { z } from 'zod';
import { costMicros as computeTokenCostMicros, estimateMaxCostMicros, estimateTokens } from '@vigas/core';
import { getAccount, getDb, reserveCredits, settleUsage } from '@vigas/db';
import { resolveSpender } from '@/lib/billing-account';
import { executeDynamicCompletion, loadDynamicRoutingState, resolveDynamicModelRoute } from '@/lib/dynamic-router';
import { apiError, rateLimit, readJson } from '@/lib/http';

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

const FOLLOW_UP_MARKER = '###FOLLOWUPS###';
const MAX_TOKENS = 2048;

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

function billingUnavailable() {
  return apiError(503, 'billing_unavailable', 'Paid models are unavailable while billing is offline. Switch to a Free model.');
}

/**
 * Dynamic multi-provider chat endpoint used by `/chat` (web & mobile).
 * Reads live models, retail pricing (Free vs Paid), endpoints, and encrypted upstream provider pools
 * directly from Postgres (+ env fallback) so adding/editing providers, keys, models, or prices in
 * `/admin` works immediately with zero code changes or app updates.
 *
 * Paid models are billed to the user's ledger account: the maximum cost is reserved before the
 * upstream call and the real cost settled after it.
 */
export async function POST(req: Request) {
  const spender = await resolveSpender(req);
  if (spender instanceof Response) return spender;
  const { accountId } = spender;

  const limited = rateLimit(`chat-ask:${spender.userId}`, 30, 60_000);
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
  const isFree = model.inputPerMillionMicros === 0 && model.outputPerMillionMicros === 0;

  if (candidates.length === 0) {
    return apiError(
      503,
      'no_available_endpoint',
      `No active upstream provider key is configured for "${model.id}" yet. Configure a provider pool in Admin.`,
    );
  }

  const turns: Array<{ role: 'user' | 'assistant'; content: string }> = [
    ...(parsed.data.history ?? []).slice(-16),
    { role: 'user', content: parsed.data.prompt },
  ];

  const price = {
    inputPerMillionMicros: model.inputPerMillionMicros,
    outputPerMillionMicros: model.outputPerMillionMicros,
  };
  const promptEstimate = turns.reduce((n, t) => n + estimateTokens(t.content) + 4, estimateTokens(SYSTEM_PROMPT) + 4);

  // A hold is what makes a paid call chargeable; without one only free models may run.
  let holdId: string | null = null;
  if (accountId) {
    const reserve = isFree ? 0 : estimateMaxCostMicros(price, promptEstimate, MAX_TOKENS);
    try {
      holdId = await reserveCredits(getDb(), accountId, reserve);
    } catch (err) {
      console.error('[api/app/chat-ask] reserveCredits failed', err);
      if (!isFree) return billingUnavailable();
    }
    if (!holdId && !isFree) {
      return apiError(
        402,
        'insufficient_credits',
        'Your credit balance is too low for this model. Top up in Dashboard or switch to a Free model.',
      );
    }
  } else if (!isFree) {
    return billingUnavailable();
  }

  const started = Date.now();
  const settle = async (usage: {
    provider: string;
    promptTokens: number;
    completionTokens: number;
    costMicros: number;
    status: 'ok' | 'error';
  }) => {
    if (!accountId || !holdId) return;
    await settleUsage(getDb(), {
      ...usage,
      holdId,
      accountId,
      apiKeyId: null,
      source: 'chat',
      modelId: model.id,
      latencyMs: Date.now() - started,
      errorCode: usage.status === 'error' ? 'upstream_error' : null,
    }).catch((err) => console.error('[api/app/chat-ask] settleUsage failed', err));
  };

  try {
    const out = await executeDynamicCompletion({
      model,
      candidates,
      systemPrompt: SYSTEM_PROMPT,
      turns,
      maxTokens: MAX_TOKENS,
    });

    const { text, followUps } = splitFollowUps(out.text);
    const promptTokens = out.inputTokens || promptEstimate;
    const completionTokens = out.outputTokens || Math.max(1, estimateTokens(out.text));
    const costMicros = isFree ? 0 : computeTokenCostMicros({ promptTokens, completionTokens }, price);
    await settle({ provider: out.providerSlug, promptTokens, completionTokens, costMicros, status: 'ok' });

    const account = accountId ? await getAccount(getDb(), accountId).catch(() => null) : null;
    return NextResponse.json(
      {
        text,
        follow_ups: followUps,
        stored: false,
        session_id: null,
        context_turns: turns.length,
        model: model.id,
        upstream_model: out.upstreamModel,
        is_free: isFree,
        cost_micros: costMicros,
        ...(account ? { balance_micros: account.balanceMicros } : {}),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    await settle({
      provider: candidates[0]?.pool.slug ?? 'unknown',
      promptTokens: 0,
      completionTokens: 0,
      costMicros: 0,
      status: 'error',
    });
    const message = err instanceof Error ? err.message : 'Model request failed.';
    return apiError(502, 'upstream_error', message);
  }
}
