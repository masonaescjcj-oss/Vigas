import { z } from 'zod';
import {
  chatMessageSchema,
  costMicros,
  estimateMaxCostMicros,
  estimateTokens,
  messageText,
} from '@vigas/core';
import { randomBase62 } from '@vigas/core/server';
import { getDb, promoScopeError, reserveCredits, settleUsage } from '@vigas/db';
import {
  executeDynamicCompletion,
  loadDynamicRoutingState,
  resolveDynamicModelRoute,
  type ChatTurn,
} from '@/lib/dynamic-router';
import { serverEnv } from '@/lib/env';
import { gatewayErrorResponse, postChatCompletion, readUpstreamError } from '@/lib/gateway';
import { apiError, rateLimit, readJson, requireAuth } from '@/lib/http';

const schema = z.object({
  model: z.string().trim().min(1).max(200),
  messages: z.array(chatMessageSchema).min(1).max(200),
  stream: z.boolean().optional(),
});

/** Long answers stream for a while; give the function room to finish and settle billing. */
export const maxDuration = 300;

/** Keep-alive comment while waiting for the model (proxies drop connections that stay silent). */
const PING_MS = 8_000;

const toUsd = (micros: number) => Number((micros / 1_000_000).toFixed(8));

function shouldTryExternalGateway(): boolean {
  const { gatewayUrl, internalToken, production } = serverEnv();
  if (!internalToken) return false;
  if (production && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(gatewayUrl)) return false;
  return true;
}

/**
 * Streams a chat completion (used by Android app `@vigas/api-client` & web clients), billed to the signed-in user's account.
 * Uses the external `apps/gateway` when configured, and seamlessly falls back to the built-in DB-driven multi-provider
 * dynamic router on serverless deployments so Android & web chat work 100% live with zero extra servers.
 */
export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  const limited = rateLimit(`chat:${auth.user.id}`, 30, 60_000);
  if (limited) return limited;
  const body = await readJson(req, schema);
  if (!body.ok) return body.res;

  if (shouldTryExternalGateway()) {
    try {
      const upstream = await postChatCompletion(
        { model: body.data.model, messages: body.data.messages, stream: true, stream_options: { include_usage: true } },
        { accountId: auth.user.accountId, source: 'chat', signal: req.signal },
      );
      if (upstream.ok && upstream.body) {
        const headers = new Headers({
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
        });
        for (const h of ['x-vigas-provider', 'x-vigas-model']) {
          const v = upstream.headers.get(h);
          if (v) headers.set(h, v);
        }
        return new Response(upstream.body, { status: 200, headers });
      }
      if (upstream.status < 500) {
        return gatewayErrorResponse(await readUpstreamError(upstream));
      }
    } catch {
      // Gateway unreachable — fall through cleanly to dynamic DB-backed router below.
    }
  }

  // Built-in dynamic multi-provider execution + Postgres credit settlement
  const state = await loadDynamicRoutingState();
  const resolved = resolveDynamicModelRoute(body.data.model, state);
  if (!resolved) {
    return apiError(404, 'model_not_found', `Model "${body.data.model}" is not available.`);
  }

  const { model, candidates } = resolved;
  if (candidates.length === 0) {
    return apiError(503, 'no_available_endpoint', `No active provider key is configured for "${model.id}" yet.`);
  }

  const isFree = model.inputPerMillionMicros === 0 && model.outputPerMillionMicros === 0;
  const price = isFree
    ? { inputPerMillionMicros: 0, outputPerMillionMicros: 0 }
    : { inputPerMillionMicros: model.inputPerMillionMicros, outputPerMillionMicros: model.outputPerMillionMicros };

  const promptEstimate = body.data.messages.reduce((n, m) => n + estimateTokens(messageText(m.content)) + 4, 0);
  const reserve = isFree ? 0 : estimateMaxCostMicros(price, promptEstimate, 2048);

  const db = getDb();
  const promoBlock = await promoScopeError(db, auth.user.accountId, [model.id], serverEnv().promoOnlyModelPrefixes, reserve);
  if (promoBlock) {
    return apiError(402, 'promo_credit_restricted', promoBlock);
  }
  const holdId = await reserveCredits(db, auth.user.accountId, reserve);
  if (!holdId) {
    return apiError(402, 'insufficient_credits', 'Insufficient credits. Add credits at https://vigas.app/dashboard or choose a Free model.');
  }

  const systemParts: string[] = [];
  const turns: ChatTurn[] = [];
  for (const msg of body.data.messages) {
    const txt = messageText(msg.content).trim();
    if (!txt) continue;
    if (msg.role === 'system') systemParts.push(txt);
    else turns.push({ role: msg.role === 'assistant' ? 'assistant' : 'user', content: txt });
  }
  if (turns.length === 0) turns.push({ role: 'user', content: systemParts.pop() ?? 'Hello' });

  const started = Date.now();
  const genId = `gen-${randomBase62(24)}`;
  const created = Math.floor(started / 1000);
  const encoder = new TextEncoder();
  const systemPrompt = systemParts.join('\n\n') || 'You are Vigas AI, a helpful assistant.';

  // The response starts at once: a first chunk names the routed model (the app shows "auto → model"
  // right away), comment pings keep proxies from closing a quiet connection while the model thinks,
  // and tokens follow as the provider produces them. A failure is sent in the stream as an `error`
  // chunk, which the client turns into an error message. Billing settles at the end.
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const sse = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  let open = true;
  const write = (raw: string) => {
    if (!open) return;
    try {
      controller.enqueue(encoder.encode(raw));
    } catch {
      open = false; // The client went away; the call still finishes so it is billed correctly.
    }
  };
  const send = (payload: unknown) => write(`data: ${JSON.stringify(payload)}\n\n`);
  const close = () => {
    clearInterval(ping);
    if (!open) return;
    open = false;
    try {
      controller.close();
    } catch {
      // Already closed.
    }
  };

  const ping = setInterval(() => write(': ping\n\n'), PING_MS);

  const run = async (): Promise<{ error: string } | null> => {
    try {
      const out = await executeDynamicCompletion({
        model,
        candidates,
        systemPrompt,
        turns,
        maxTokens: 2048,
        onDelta: (text) => {
          send({ id: genId, object: 'chat.completion.chunk', created, model: model.id, choices: [{ index: 0, delta: { content: text }, finish_reason: null }] });
        },
      });

      const promptTokens = out.inputTokens || promptEstimate;
      const completionTokens = out.outputTokens || Math.max(1, estimateTokens(out.text));
      const billedMicros = isFree ? 0 : costMicros({ promptTokens, completionTokens }, price);
      await settleUsage(db, {
        holdId,
        accountId: auth.user.accountId,
        apiKeyId: null,
        source: 'chat',
        modelId: model.id,
        provider: out.providerSlug,
        promptTokens,
        completionTokens,
        costMicros: billedMicros,
        latencyMs: Date.now() - started,
        status: 'ok',
      }).catch((err) => console.error('[api/app/chat] settleUsage failed', err));

      send({
        id: genId,
        object: 'chat.completion.chunk',
        created,
        model: model.id,
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens,
          cost: toUsd(billedMicros),
        },
      });
      write('data: [DONE]\n\n');
      close();
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Model request failed.';
      await settleUsage(db, {
        holdId,
        accountId: auth.user.accountId,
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
      }).catch(() => {});
      console.warn('[api/app/chat] failed', model.id, `${Date.now() - started}ms`, message);
      send({ choices: [], error: { code: 'upstream_error', message } });
      close();
      return { error: message };
    }
  };

  send({ id: genId, object: 'chat.completion.chunk', created, model: model.id, choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] });
  void run();

  return new Response(sse, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      'X-Vigas-Model': model.id,
      'X-Vigas-Provider': 'vigas-edge',
    },
  });
}
