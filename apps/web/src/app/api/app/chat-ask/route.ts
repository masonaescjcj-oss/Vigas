import { NextResponse } from 'next/server';
import { z } from 'zod';
import { costMicros as computeTokenCostMicros } from '@vigas/core';
import { getRequestAuth } from '@/lib/auth';
import { executeDynamicCompletion, loadDynamicRoutingState, resolveDynamicModelRoute } from '@/lib/dynamic-router';
import { apiError, rateLimit, readJson } from '@/lib/http';
import {
  debitPromoWallet,
  readPromoWalletFromRequest,
  setPromoWalletCookie,
  verifySupabaseBearerUser,
} from '@/lib/welcome-wallet';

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
 */
export async function POST(req: Request) {
  const pgAuth = await getRequestAuth(req).catch(() => null);
  const supaUser = pgAuth ? null : await verifySupabaseBearerUser(req);
  const userId = pgAuth?.user.id ?? supaUser?.id ?? null;
  if (!userId) {
    return apiError(401, 'unauthorized', 'Please sign in to chat with Vigas models.');
  }

  const limited = rateLimit(`chat-ask:${userId}`, 30, 60_000);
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

  const walletState = readPromoWalletFromRequest(req, userId);
  if (!isFree && walletState.bal <= 0) {
    return apiError(
      402,
      'insufficient_credits',
      'Your credit balance is empty. Top up in Dashboard or switch to a Free model.',
    );
  }

  const turns: Array<{ role: 'user' | 'assistant'; content: string }> = [
    ...(parsed.data.history ?? []).slice(-16),
    { role: 'user', content: parsed.data.prompt },
  ];

  try {
    const out = await executeDynamicCompletion({
      model,
      candidates,
      systemPrompt: SYSTEM_PROMPT,
      turns,
      maxTokens: 2048,
    });

    const { text, followUps } = splitFollowUps(out.text);
    const costMicros = isFree
      ? 0
      : computeTokenCostMicros(
          {
            promptTokens: out.inputTokens || Math.ceil(parsed.data.prompt.length / 4),
            completionTokens: out.outputTokens || Math.ceil(text.length / 4),
          },
          {
            inputPerMillionMicros: model.inputPerMillionMicros,
            outputPerMillionMicros: model.outputPerMillionMicros,
          },
        );

    const nextWallet = costMicros > 0 ? debitPromoWallet(walletState, costMicros) : walletState;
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
        cost_micros: costMicros,
        balance_micros: nextWallet.bal,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
    setPromoWalletCookie(res, nextWallet);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Model request failed.';
    return apiError(502, 'upstream_error', message);
  }
}
