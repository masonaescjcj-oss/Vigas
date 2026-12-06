import {
  chatCompletionRequestSchema,
  costMicros,
  estimateMaxCostMicros,
  estimateTokens,
  messageText,
} from '@vigas/core';
import { randomBase62 } from '@vigas/core/server';
import { getDb, keySpendThisMonth, promoScopeError, reserveCredits, settleUsage } from '@vigas/db';
import {
  executeDynamicCompletion,
  loadDynamicRoutingState,
  resolveDynamicModelRoute,
  type ChatTurn,
} from '@/lib/dynamic-router';
import { serverEnv } from '@/lib/env';
import { rateLimit } from '@/lib/http';
import { authenticateV1Request, V1_CORS_HEADERS, v1Error, v1Json, v1Options } from '@/lib/v1-api';

export function OPTIONS() {
  return v1Options();
}

const toUsd = (micros: number) => Number((micros / 1_000_000).toFixed(8));

function buildSseBody(opts: {
  id: string;
  created: number;
  modelId: string;
  content: string;
  promptTokens: number;
  completionTokens: number;
  costMicros: number;
}): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      // Chunk content cleanly into readable SSE frames for streaming SDKs & mobile clients.
      const chunkSize = 48;
      for (let i = 0; i < opts.content.length; i += chunkSize) {
        send({
          id: opts.id,
          object: 'chat.completion.chunk',
          created: opts.created,
          model: opts.modelId,
          choices: [{ index: 0, delta: { role: i === 0 ? 'assistant' : undefined, content: opts.content.slice(i, i + chunkSize) }, finish_reason: null }],
        });
      }
      send({
        id: opts.id,
        object: 'chat.completion.chunk',
        created: opts.created,
        model: opts.modelId,
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: opts.promptTokens,
          completion_tokens: opts.completionTokens,
          total_tokens: opts.promptTokens + opts.completionTokens,
          cost: toUsd(opts.costMicros),
        },
      });
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
}

/**
 * OpenAI-compatible `POST /v1/chat/completions` & `POST /api/v1/chat/completions`.
 * Authenticates customer Vigas API keys (`sk-vg-v1-...`), routes dynamically across all
 * admin-managed upstream provider pools (OpenAI, OpenRouter, Anthropic, Gemini, You.com, etc.),
 * and handles Free ($0) and Paid atomic credit billing transparently.
 */
export async function POST(req: Request) {
  const auth = await authenticateV1Request(req);
  if (!auth.ok) return auth.res;

  const limited = rateLimit(`v1:${auth.key.apiKeyId}`, 60, 60_000);
  if (limited) {
    return v1Error(429, 'Rate limit exceeded. Retry in a few seconds.', 'rate_limit_error', 'rate_limited');
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return v1Error(400, 'Request body must be valid JSON.', 'invalid_request_error', 'invalid_json');
  }

  const parsed = chatCompletionRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` at "${issue.path.join('.')}"` : '';
    return v1Error(400, `Invalid request${where}: ${issue?.message ?? 'bad input'}`, 'invalid_request_error', 'invalid_request');
  }

  const body = parsed.data;
  const state = await loadDynamicRoutingState();
  const resolved = resolveDynamicModelRoute(body.model, state);
  if (!resolved) {
    return v1Error(404, `Model "${body.model}" was not found in the Vigas catalog.`, 'not_found_error', 'model_not_found');
  }

  const { model, candidates } = resolved;
  if (candidates.length === 0) {
    return v1Error(503, `No active upstream provider is configured for "${model.id}" yet.`, 'api_error', 'no_available_endpoint');
  }

  const maxTokens = body.max_completion_tokens ?? body.max_tokens ?? 2048;
  const promptEstimate = body.messages.reduce((n, m) => n + estimateTokens(messageText(m.content)) + 4, 0);
  if (promptEstimate > model.contextLength) {
    return v1Error(
      400,
      `Prompt is about ${promptEstimate} tokens; "${model.id}" accepts up to ${model.contextLength}.`,
      'invalid_request_error',
      'context_length_exceeded',
    );
  }

  const isFree = model.inputPerMillionMicros === 0 && model.outputPerMillionMicros === 0;
  const price = isFree
    ? { inputPerMillionMicros: 0, outputPerMillionMicros: 0 }
    : { inputPerMillionMicros: model.inputPerMillionMicros, outputPerMillionMicros: model.outputPerMillionMicros };

  const db = getDb();
  const reserve = isFree ? 0 : estimateMaxCostMicros(price, promptEstimate, maxTokens);

  if (!isFree && auth.key.monthlyLimitMicros !== null && reserve > 0) {
    const spent = await keySpendThisMonth(db, auth.key.apiKeyId);
    if (spent + reserve > auth.key.monthlyLimitMicros) {
      return v1Error(
        402,
        `This API key's monthly limit of $${(auth.key.monthlyLimitMicros / 1e6).toFixed(2)} would be exceeded.`,
        'insufficient_quota',
        'key_limit_reached',
      );
    }
  }

  const promoBlock = await promoScopeError(db, auth.key.accountId, [model.id], serverEnv().promoOnlyModelPrefixes, reserve);
  if (promoBlock) {
    return v1Error(402, promoBlock, 'insufficient_quota', 'promo_credit_restricted');
  }

  const holdId = await reserveCredits(db, auth.key.accountId, reserve);
  if (!holdId) {
    return v1Error(
      402,
      'Insufficient credits. Add credits at https://vigas.app/dashboard or use a Free model.',
      'insufficient_quota',
      'insufficient_credits',
    );
  }

  const systemParts: string[] = [];
  const turns: ChatTurn[] = [];
  for (const msg of body.messages) {
    const txt = messageText(msg.content).trim();
    if (!txt) continue;
    if (msg.role === 'system') systemParts.push(txt);
    else turns.push({ role: msg.role === 'assistant' ? 'assistant' : 'user', content: txt });
  }
  if (turns.length === 0) {
    turns.push({ role: 'user', content: systemParts.pop() ?? 'Hello' });
  }
  const systemPrompt = systemParts.join('\n\n') || 'You are a helpful AI assistant.';

  const started = Date.now();
  const genId = `gen-${randomBase62(24)}`;
  const created = Math.floor(started / 1000);

  try {
    const out = await executeDynamicCompletion({
      model,
      candidates,
      systemPrompt,
      turns,
      maxTokens,
    });

    const promptTokens = out.inputTokens || promptEstimate;
    const completionTokens = out.outputTokens || Math.max(1, estimateTokens(out.text));
    const billedMicros = isFree ? 0 : costMicros({ promptTokens, completionTokens }, price);
    const latencyMs = Date.now() - started;

    await settleUsage(db, {
      holdId,
      accountId: auth.key.accountId,
      apiKeyId: auth.key.apiKeyId,
      source: 'api',
      modelId: model.id,
      provider: out.providerSlug,
      promptTokens,
      completionTokens,
      costMicros: billedMicros,
      latencyMs,
      status: 'ok',
    }).catch((err) => console.error('[v1/chat/completions] settleUsage failed', err));

    const extraHeaders = {
      'X-Vigas-Model': model.id,
      'X-Vigas-Provider': 'vigas-edge',
    };

    if (body.stream) {
      return new Response(
        buildSseBody({
          id: genId,
          created,
          modelId: model.id,
          content: out.text,
          promptTokens,
          completionTokens,
          costMicros: billedMicros,
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
            ...V1_CORS_HEADERS,
            ...extraHeaders,
          },
        },
      );
    }

    return v1Json(
      {
        id: genId,
        object: 'chat.completion',
        created,
        model: model.id,
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: out.text },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens,
          cost: toUsd(billedMicros),
        },
      },
      200,
      extraHeaders,
    );
  } catch (err) {
    const latencyMs = Date.now() - started;
    const message = err instanceof Error ? err.message : 'All upstream providers failed.';
    await settleUsage(db, {
      holdId,
      accountId: auth.key.accountId,
      apiKeyId: auth.key.apiKeyId,
      source: 'api',
      modelId: model.id,
      provider: candidates[0]?.pool.slug ?? 'unknown',
      promptTokens: 0,
      completionTokens: 0,
      costMicros: 0,
      latencyMs,
      status: 'error',
      errorCode: 'upstream_error',
    }).catch(() => {});
    return v1Error(502, message, 'upstream_error', 'upstream_error');
  }
}
