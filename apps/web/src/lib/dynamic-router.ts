import {
  AUTO_MODEL_ID,
  DEFAULT_AUTO_MODEL_ID,
  cursorAfterSuccess,
  isKeyRotationStrategy,
  orderKeyAttempts,
  resolveModelId,
  type KeyRotationStrategy,
  type ModelInfo,
  type ProviderEndpoint,
} from '@vigas/core';
import { seedEndpoints, seedModels } from '@vigas/core/seed';
import {
  getAppConfig,
  getDb,
  listEndpoints,
  listModels,
  loadActiveUpstreamProviders,
  type ActiveDbUpstreamProvider,
  type UpstreamProviderKind,
} from '@vigas/db';

export interface ResolvedProviderPool {
  slug: string;
  kind: UpstreamProviderKind;
  baseUrl: string;
  keyStrategy: ActiveDbUpstreamProvider['keyStrategy'];
  allowedModels: string[] | null;
  enabled: boolean;
  keys: Array<{ key: string; label: string }>;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface DynamicCompletionResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  modelId: string;
  upstreamModel: string;
  providerSlug: string;
}

export interface DiscoveredUpstreamModel {
  upstreamId: string;
  suggestedModelId: string;
  name: string;
  org: string;
  contextLength: number;
  wholesaleInputUsd: number;
  wholesaleOutputUsd: number;
  isFree: boolean;
  description?: string;
}

export interface ProviderProbeResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  modelsCount: number;
  sampleModels: string[];
  error?: string;
}

const ENV_PROVIDER_DEFAULTS: ReadonlyArray<{
  slug: string;
  kind: UpstreamProviderKind;
  baseUrl: string;
  envKeys: string[];
  baseUrlEnv?: string;
}> = [
  {
    slug: 'google',
    kind: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    envKeys: ['GOOGLE_API_KEYS', 'GEMINI_API_KEYS', 'GOOGLE_API_KEY'],
    baseUrlEnv: 'GOOGLE_BASE_URL',
  },
  {
    slug: 'sevenapi',
    kind: 'anthropic',
    baseUrl: 'https://7api.st/v1',
    envKeys: ['SEVENAPI_API_KEYS', 'SEVENAPI_API_KEY'],
    baseUrlEnv: 'SEVENAPI_BASE_URL',
  },
  {
    slug: 'you',
    kind: 'youcom',
    baseUrl: 'https://api.you.com',
    envKeys: ['YOU_API_KEYS', 'YOU_API_KEY'],
    baseUrlEnv: 'YOU_BASE_URL',
  },
  {
    slug: 'openai',
    kind: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    envKeys: ['OPENAI_API_KEYS', 'OPENAI_API_KEY'],
    baseUrlEnv: 'OPENAI_BASE_URL',
  },
  {
    slug: 'anthropic',
    kind: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    envKeys: ['ANTHROPIC_API_KEYS', 'ANTHROPIC_API_KEY'],
    baseUrlEnv: 'ANTHROPIC_BASE_URL',
  },
  {
    slug: 'openrouter',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    envKeys: ['OPENROUTER_API_KEYS', 'OPENROUTER_API_KEY'],
    baseUrlEnv: 'OPENROUTER_BASE_URL',
  },
  {
    slug: 'deepseek',
    kind: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    envKeys: ['DEEPSEEK_API_KEYS', 'DEEPSEEK_API_KEY'],
    baseUrlEnv: 'DEEPSEEK_BASE_URL',
  },
  {
    slug: 'groq',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    envKeys: ['GROQ_API_KEYS', 'GROQ_API_KEY'],
    baseUrlEnv: 'GROQ_BASE_URL',
  },
  {
    slug: 'together',
    kind: 'openai',
    baseUrl: 'https://api.together.xyz/v1',
    envKeys: ['TOGETHER_API_KEYS', 'TOGETHER_API_KEY'],
    baseUrlEnv: 'TOGETHER_BASE_URL',
  },
  {
    slug: 'xai',
    kind: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    envKeys: ['XAI_API_KEYS', 'XAI_API_KEY'],
    baseUrlEnv: 'XAI_BASE_URL',
  },
];

// Per-provider key cursor, cooldowns and usage counters in warm serverless memory.
const providerCursor = new Map<string, number>();
const keyCooldownUntil = new Map<string, number>();
const keyUses = new Map<string, number>();

/**
 * Rotation for env-configured pools. `<SLUG>_KEY_STRATEGY` (e.g. GOOGLE_KEY_STRATEGY=least_used)
 * overrides it; multi-key free pools (AI Studio, You.com) default to random.
 */
function envKeyStrategy(slug: string): KeyRotationStrategy {
  const raw = process.env[`${slug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_KEY_STRATEGY`]?.trim().toLowerCase();
  if (isKeyRotationStrategy(raw)) return raw;
  return slug === 'google' || slug === 'you' ? 'random' : 'sticky';
}

function splitKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;/\s]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 8);
}

function mergeKeySpecs(
  primary: Array<{ key: string; label: string }>,
  secondary: Array<{ key: string; label: string }>,
): Array<{ key: string; label: string }> {
  const seen = new Set<string>();
  const out: Array<{ key: string; label: string }> = [];
  for (const item of [...primary, ...secondary]) {
    const clean = item.key.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push({ key: clean, label: item.label });
  }
  return out;
}

function isAllowedByProvider(pool: ResolvedProviderPool, modelId: string): boolean {
  if (!pool.allowedModels || pool.allowedModels.length === 0) return true;
  const target = modelId.trim().toLowerCase();
  return pool.allowedModels.some((rule) => {
    const r = rule.trim().toLowerCase();
    if (r === '*' || r === 'all') return true;
    if (r.endsWith('*')) return target.startsWith(r.slice(0, -1));
    if (r.endsWith('/')) return target.startsWith(r);
    return target === r;
  });
}

function cleanBase(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function anthropicEndpoint(baseUrl: string, suffix: '/messages' | '/models'): string {
  const clean = cleanBase(baseUrl);
  if (clean.endsWith('/v1')) return `${clean}${suffix}`;
  return `${clean}/v1${suffix}`;
}

export interface DynamicRoutingState {
  models: ModelInfo[];
  endpoints: ProviderEndpoint[];
  pools: Map<string, ResolvedProviderPool>;
  /** What `vigas/auto` answers with (admin setting, Gemini 4 Hydrogen by default). */
  autoModelId?: string;
}

/**
 * Each chat used to read models, endpoints, providers (decrypting every key) and settings from the
 * database before the first token. One instance now reuses that for a few seconds, so back-to-back
 * messages start at once; an edit in `/admin` still applies within ROUTING_STATE_TTL_MS.
 */
const ROUTING_STATE_TTL_MS = 15_000;
let routingCache: { at: number; promise: Promise<DynamicRoutingState> } | null = null;

/** Drops the cached routing state, so the next request reads the admin's latest settings. */
export function invalidateDynamicRoutingState(): void {
  routingCache = null;
}

/**
 * Loads the live routing catalog (models, endpoints, and merged DB + env upstream provider pools).
 * Any provider, key, model, or price edited in `/admin` takes effect within ROUTING_STATE_TTL_MS, with no redeploy.
 */
export function loadDynamicRoutingState(): Promise<DynamicRoutingState> {
  const now = Date.now();
  if (routingCache && now - routingCache.at < ROUTING_STATE_TTL_MS) return routingCache.promise;
  const promise = readDynamicRoutingState();
  routingCache = { at: now, promise };
  // A failed read must not be served to the next requests.
  promise.catch(() => {
    if (routingCache?.promise === promise) routingCache = null;
  });
  return promise;
}

async function readDynamicRoutingState(): Promise<DynamicRoutingState> {
  const pools = new Map<string, ResolvedProviderPool>();

  // 1. Seed env-configured fallback pools first.
  for (const spec of ENV_PROVIDER_DEFAULTS) {
    const keys: Array<{ key: string; label: string }> = [];
    for (const envName of spec.envKeys) {
      for (const k of splitKeys(process.env[envName])) {
        keys.push({ key: k, label: `${spec.slug}-env-${keys.length + 1}` });
      }
    }
    const baseUrl = cleanBase((spec.baseUrlEnv ? process.env[spec.baseUrlEnv] : undefined) || spec.baseUrl);
    if (keys.length > 0) {
      pools.set(spec.slug, {
        slug: spec.slug,
        kind: spec.kind,
        baseUrl,
        keyStrategy: envKeyStrategy(spec.slug),
        allowedModels: null,
        enabled: true,
        keys: mergeKeySpecs(keys, []),
      });
    }
  }

  let catalogModels: ModelInfo[] = [];
  let catalogEndpoints: ProviderEndpoint[] = [];
  let autoModelId = DEFAULT_AUTO_MODEL_ID;

  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const [dbModels, dbEndpoints, dbProviders, appConfig] = await Promise.all([
        listModels(db).catch(() => []),
        listEndpoints(db).catch(() => []),
        loadActiveUpstreamProviders(db).catch(() => []),
        getAppConfig(db).catch(() => null),
      ]);
      catalogModels = dbModels;
      catalogEndpoints = dbEndpoints;
      if (appConfig?.config.autoModel) autoModelId = appConfig.config.autoModel;

      for (const row of dbProviders) {
        const envPool = pools.get(row.slug);
        if (!row.enabled) {
          pools.set(row.slug, {
            slug: row.slug,
            kind: row.kind,
            baseUrl: cleanBase(row.baseUrl),
            keyStrategy: row.keyStrategy,
            allowedModels: row.allowedModels,
            enabled: false,
            keys: [],
          });
          continue;
        }
        const merged = mergeKeySpecs(
          row.keys.map((k) => ({ key: k.key, label: k.label })),
          envPool?.keys ?? [],
        );
        pools.set(row.slug, {
          slug: row.slug,
          kind: row.kind,
          baseUrl: cleanBase(row.baseUrl),
          keyStrategy: row.keyStrategy,
          allowedModels: row.allowedModels,
          enabled: true,
          keys: merged,
        });
      }
    } catch {
      // Fallback safely to seed + env below.
    }
  }

  if (catalogModels.length === 0) catalogModels = [...seedModels];
  if (catalogEndpoints.length === 0) catalogEndpoints = [...seedEndpoints];

  return { models: catalogModels, endpoints: catalogEndpoints, pools, autoModelId };
}

/** Resolves a requested model ID (including `vigas/auto` or upstream aliases) to its live ModelInfo + ordered endpoints. */
export function resolveDynamicModelRoute(
  requestedId: string,
  state: DynamicRoutingState,
): { model: ModelInfo; candidates: Array<{ endpoint: ProviderEndpoint; pool: ResolvedProviderPool }> } | null {
  const trimmed = requestedId.trim();
  const isRoutableEndpoint = (e: ProviderEndpoint) => {
    if (!e.enabled) return false;
    const pool = state.pools.get(e.provider);
    if (!pool || !pool.enabled || pool.keys.length === 0) return false;
    return isAllowedByProvider(pool, e.modelId);
  };

  let targetModel: ModelInfo | undefined;
  if (trimmed === AUTO_MODEL_ID) {
    const autoModels = state.models.filter((m) => m.auto);
    const routable = (m: ModelInfo) => state.endpoints.some((e) => e.modelId === m.id && isRoutableEndpoint(e));
    // vigas/auto answers with the admin's pick (Gemini 4 Hydrogen by default) whenever it has a key;
    // otherwise the default, then the auto pool.
    const preferred = [state.autoModelId, DEFAULT_AUTO_MODEL_ID]
      .map((id) => (id ? state.models.find((m) => m.id === id) : undefined))
      .find((m): m is ModelInfo => Boolean(m && routable(m)));
    targetModel =
      preferred ??
      autoModels.find(routable) ??
      state.models.find((m) => state.endpoints.some((e) => e.modelId === m.id && isRoutableEndpoint(e))) ??
      autoModels[0] ??
      state.models[0];
  } else {
    const resolvedId = resolveModelId(trimmed, state.models, state.endpoints) ?? trimmed.toLowerCase();
    targetModel =
      state.models.find((m) => m.id.toLowerCase() === resolvedId.toLowerCase()) ??
      state.models.find((m) => m.id === DEFAULT_AUTO_MODEL_ID);
  }

  if (!targetModel) return null;

  const matchingEndpoints = state.endpoints
    .filter((e) => e.modelId === targetModel!.id && isRoutableEndpoint(e))
    .sort((a, b) => a.priority - b.priority);

  const candidates = matchingEndpoints
    .map((endpoint) => ({ endpoint, pool: state.pools.get(endpoint.provider)! }))
    .filter((c) => Boolean(c.pool));

  return { model: targetModel, candidates };
}

async function callSingleUpstream(
  pool: ResolvedProviderPool,
  apiKey: string,
  upstreamModel: string,
  systemPrompt: string,
  turns: ChatTurn[],
  maxTokens: number,
  timeoutMs = CALL_TIMEOUT_MS,
): Promise<{
  ok: true;
  text: string;
  inputTokens: number;
  outputTokens: number;
} | {
  ok: false;
  status: number;
  message: string;
  rawBody: string;
}> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    if (pool.kind === 'gemini') {
      const url = `${pool.baseUrl}/models/${encodeURIComponent(upstreamModel)}:generateContent`;
      const send = (thinking: boolean) =>
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(geminiBody(upstreamModel, systemPrompt, turns, maxTokens, thinking)),
          signal: ctrl.signal,
          cache: 'no-store',
        });
      let res = await send(true);
      if (res.status === 400 && geminiThinkingConfig(upstreamModel)) {
        const raw = await res.text().catch(() => '');
        if (!/thinking/i.test(raw)) return { ok: false, status: 400, message: extractErrMsg(raw, 400), rawBody: raw };
        geminiNoThinking.add(upstreamModel);
        res = await send(false);
      }
      if (!res.ok) {
        const rawBody = await res.text().catch(() => '');
        return { ok: false, status: res.status, message: extractErrMsg(rawBody, res.status), rawBody };
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text ?? '')
        .join('')
        .trim();
      if (!text) return { ok: false, status: 502, message: 'Model returned an empty response.', rawBody: '' };
      return {
        ok: true,
        text,
        inputTokens: Number(data.usageMetadata?.promptTokenCount ?? 0),
        outputTokens: Number(data.usageMetadata?.candidatesTokenCount ?? 0),
      };
    }

    if (pool.kind === 'anthropic') {
      const url = anthropicEndpoint(pool.baseUrl, '/messages');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: upstreamModel,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages: turns.map((t) => ({ role: t.role, content: t.content })),
        }),
        signal: ctrl.signal,
        cache: 'no-store',
      });
      if (!res.ok) {
        const rawBody = await res.text().catch(() => '');
        return { ok: false, status: res.status, message: extractErrMsg(rawBody, res.status), rawBody };
      }
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const text = (data.content ?? [])
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text ?? '')
        .join('')
        .trim();
      if (!text) return { ok: false, status: 502, message: 'Model returned an empty response.', rawBody: '' };
      return {
        ok: true,
        text,
        inputTokens: Number(data.usage?.input_tokens ?? 0),
        outputTokens: Number(data.usage?.output_tokens ?? 0),
      };
    }

    if (pool.kind === 'youcom') {
      const promptInput = turns
        .map((t) => `${t.role === 'assistant' ? 'Assistant' : 'User'}: ${t.content}`)
        .join('\n\n');
      const url = `${pool.baseUrl}/v1/agents/runs`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          agent: upstreamModel,
          input: `${systemPrompt}\n\n${promptInput}`,
          stream: false,
        }),
        signal: ctrl.signal,
        cache: 'no-store',
      });
      if (!res.ok) {
        const rawBody = await res.text().catch(() => '');
        return { ok: false, status: res.status, message: extractErrMsg(rawBody, res.status), rawBody };
      }
      const data = (await res.json()) as {
        output?: Array<{ text?: string; content?: string }>;
        answer?: string;
      };
      const text = (
        data.output?.map((o) => o.text ?? o.content ?? '').join('\n') ||
        data.answer ||
        ''
      ).trim();
      if (!text) return { ok: false, status: 502, message: 'You.com agent returned an empty response.', rawBody: '' };
      return {
        ok: true,
        text,
        inputTokens: Math.ceil(promptInput.length / 4),
        outputTokens: Math.ceil(text.length / 4),
      };
    }

    // Default: OpenAI-compatible (`/chat/completions`) — works for OpenAI, OpenRouter, DeepSeek, Groq, Together, xAI, Fireworks, Custom relays.
    const url = `${pool.baseUrl}/chat/completions`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: upstreamModel,
        max_tokens: maxTokens,
        temperature: 0.7,
        messages: [
          { role: 'system', content: systemPrompt },
          ...turns.map((t) => ({ role: t.role, content: t.content })),
        ],
      }),
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      const rawBody = await res.text().catch(() => '');
      return { ok: false, status: res.status, message: extractErrMsg(rawBody, res.status), rawBody };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const rawContent = data.choices?.[0]?.message?.content;
    const text = (
      typeof rawContent === 'string'
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent.map((p) => p.text ?? '').join('')
          : ''
    ).trim();
    if (!text) return { ok: false, status: 502, message: 'Model returned an empty response.', rawBody: '' };
    return {
      ok: true,
      text,
      inputTokens: Number(data.usage?.prompt_tokens ?? 0),
      outputTokens: Number(data.usage?.completion_tokens ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      status: 504,
      message: err instanceof Error ? err.message : 'Upstream request timed out.',
      rawBody: '',
    };
  } finally {
    clearTimeout(timer);
  }
}

type UpstreamOutcome =
  | { ok: true; text: string; inputTokens: number; outputTokens: number }
  | { ok: false; status: number; message: string; rawBody: string };

/** Yields the `data:` payloads of a server-sent-events body. */
async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).replace(/\r$/, '');
        buf = buf.slice(nl + 1);
        if (line.startsWith('data:')) yield line.slice(5).trimStart();
      }
    }
    const tail = buf.trim();
    if (tail.startsWith('data:')) yield tail.slice(5).trimStart();
  } finally {
    reader.releaseLock();
  }
}

const parseJson = <T,>(s: string): T | null => {
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
};

/**
 * Wait this long for the first token, then allow STREAM_IDLE_MS between events. Short, so a stuck
 * provider hands over to the next fallback quickly instead of leaving the user staring at dots.
 */
const STREAM_FIRST_TOKEN_MS = 25_000;
const STREAM_IDLE_MS = 60_000;
/** A whole non-streamed answer may take longer than a first token. */
const CALL_TIMEOUT_MS = 45_000;
/**
 * All fallbacks of one request together get this long before the first token. The app gives up at
 * 90 s, so the server answers with a clear error before that instead of the app timing out.
 */
const FIRST_TOKEN_BUDGET_MS = 75_000;
/** Below this, another attempt can't produce an answer in time; stop and report. */
const MIN_ATTEMPT_MS = 5_000;

/** Upstream Gemini models that rejected our thinking setting; sent without it from then on. */
const geminiNoThinking = new Set<string>();

/**
 * Gemini models think before the first visible token, which is most of the wait on a short chat
 * message. Chat replies don't need deep reasoning, so ask for the lightest setting each family accepts.
 * Anything a model rejects (HTTP 400 naming thinking) is retried once without it and remembered.
 */
function geminiThinkingConfig(upstreamModel: string): Record<string, unknown> | null {
  if (geminiNoThinking.has(upstreamModel)) return null;
  const m = upstreamModel.toLowerCase();
  if (/gemini-2\.5-flash/.test(m)) return { thinkingBudget: 0 };
  if (/gemini-(?:[3-9]|\d{2})/.test(m)) return { thinkingLevel: 'low' };
  return null;
}

function geminiBody(upstreamModel: string, systemPrompt: string, turns: ChatTurn[], maxTokens: number, thinking: boolean) {
  const thinkingConfig = thinking ? geminiThinkingConfig(upstreamModel) : null;
  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: turns.map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.content }] })),
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7, ...(thinkingConfig ? { thinkingConfig } : {}) },
  };
}

/**
 * Streaming variant of callSingleUpstream: text is passed to `onDelta` as the provider produces it.
 * A failure before the first token returns ok:false so the caller can fail over; a failure after
 * text was shown keeps what arrived (the user already saw it) and returns ok:true.
 */
async function callSingleUpstreamStream(
  pool: ResolvedProviderPool,
  apiKey: string,
  upstreamModel: string,
  systemPrompt: string,
  turns: ChatTurn[],
  maxTokens: number,
  onDelta: (text: string) => void,
  firstTokenMs = STREAM_FIRST_TOKEN_MS,
): Promise<UpstreamOutcome> {
  if (pool.kind === 'youcom') {
    // You.com agents answer in one piece; pass it on as a single delta.
    const out = await callSingleUpstream(pool, apiKey, upstreamModel, systemPrompt, turns, maxTokens, Math.max(firstTokenMs, MIN_ATTEMPT_MS));
    if (out.ok) onDelta(out.text);
    return out;
  }

  const ctrl = new AbortController();
  let timer = setTimeout(() => ctrl.abort(), firstTokenMs);
  const touch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ctrl.abort(), STREAM_IDLE_MS);
  };
  let text = '';
  let inputTokens = 0;
  let outputTokens = 0;
  const emit = (piece: string | undefined) => {
    if (!piece) return;
    // Drop leading whitespace before the first visible character, like the non-streaming path's trim().
    const next = text ? piece : piece.replace(/^\s+/, '');
    if (!next) return;
    text += next;
    touch();
    onDelta(next);
  };

  const request = (body: unknown, url: string, headers: Record<string, string>) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: 'no-store',
    });

  try {
    let res: Response;
    if (pool.kind === 'gemini') {
      const url = `${pool.baseUrl}/models/${encodeURIComponent(upstreamModel)}:streamGenerateContent?alt=sse`;
      const auth = { 'x-goog-api-key': apiKey };
      res = await request(geminiBody(upstreamModel, systemPrompt, turns, maxTokens, true), url, auth);
      if (res.status === 400 && geminiThinkingConfig(upstreamModel)) {
        const raw = await res.text().catch(() => '');
        if (!/thinking/i.test(raw)) return { ok: false, status: 400, message: extractErrMsg(raw, 400), rawBody: raw };
        geminiNoThinking.add(upstreamModel);
        res = await request(geminiBody(upstreamModel, systemPrompt, turns, maxTokens, false), url, auth);
      }
    } else if (pool.kind === 'anthropic') {
      res = await request(
        {
          model: upstreamModel,
          max_tokens: maxTokens,
          system: systemPrompt,
          stream: true,
          messages: turns.map((t) => ({ role: t.role, content: t.content })),
        },
        anthropicEndpoint(pool.baseUrl, '/messages'),
        { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      );
    } else {
      const body = {
        model: upstreamModel,
        max_tokens: maxTokens,
        temperature: 0.7,
        stream: true,
        stream_options: { include_usage: true },
        messages: [{ role: 'system', content: systemPrompt }, ...turns.map((t) => ({ role: t.role, content: t.content }))],
      };
      const url = `${pool.baseUrl}/chat/completions`;
      const auth = { Authorization: `Bearer ${apiKey}` };
      res = await request(body, url, auth);
      if (res.status === 400) {
        // Some OpenAI-compatible relays reject stream_options; retry once without it.
        const raw = await res.text().catch(() => '');
        if (!/stream_options|include_usage/i.test(raw)) return { ok: false, status: 400, message: extractErrMsg(raw, 400), rawBody: raw };
        res = await request({ ...body, stream_options: undefined }, url, auth);
      }
    }

    if (!res.ok || !res.body) {
      const rawBody = await res.text().catch(() => '');
      return { ok: false, status: res.status || 502, message: extractErrMsg(rawBody, res.status), rawBody };
    }

    for await (const data of sseData(res.body)) {
      // Once text flows, any event keeps the stream alive. Before that only the first-token deadline
      // counts: a model that sends empty events (thought signatures, keep-alives) for minutes must
      // still hand over to the next fallback in time.
      if (text) touch();
      if (data === '[DONE]') break;
      if (pool.kind === 'gemini') {
        const chunk = parseJson<{
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        }>(data);
        if (!chunk) continue;
        for (const part of chunk.candidates?.[0]?.content?.parts ?? []) if (!part.thought) emit(part.text);
        if (chunk.usageMetadata) {
          inputTokens = Number(chunk.usageMetadata.promptTokenCount ?? inputTokens);
          outputTokens = Number(chunk.usageMetadata.candidatesTokenCount ?? outputTokens);
        }
      } else if (pool.kind === 'anthropic') {
        const ev = parseJson<{
          type?: string;
          delta?: { type?: string; text?: string };
          message?: { usage?: { input_tokens?: number } };
          usage?: { output_tokens?: number };
        }>(data);
        if (!ev) continue;
        if (ev.type === 'message_start') inputTokens = Number(ev.message?.usage?.input_tokens ?? 0);
        else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') emit(ev.delta.text);
        else if (ev.type === 'message_delta') outputTokens = Number(ev.usage?.output_tokens ?? outputTokens);
      } else {
        const chunk = parseJson<{
          choices?: Array<{ delta?: { content?: string | null } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
          error?: { message?: string };
        }>(data);
        if (!chunk) continue;
        if (chunk.error && !text) return { ok: false, status: 502, message: chunk.error.message ?? 'Upstream error.', rawBody: data };
        emit(chunk.choices?.[0]?.delta?.content ?? undefined);
        if (chunk.usage) {
          inputTokens = Number(chunk.usage.prompt_tokens ?? inputTokens);
          outputTokens = Number(chunk.usage.completion_tokens ?? outputTokens);
        }
      }
    }
  } catch (err) {
    if (!text) {
      return { ok: false, status: 504, message: err instanceof Error ? err.message : 'Upstream request timed out.', rawBody: '' };
    }
  } finally {
    clearTimeout(timer);
  }

  if (!text) return { ok: false, status: 502, message: 'Model returned an empty response.', rawBody: '' };
  return { ok: true, text, inputTokens, outputTokens };
}

function extractErrMsg(rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed.error === 'string' && parsed.error) return parsed.error.slice(0, 200);
    if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) return parsed.error.message.slice(0, 200);
    if (parsed.message) return parsed.message.slice(0, 200);
  } catch {
    // Plain text error body.
  }
  return rawBody ? rawBody.slice(0, 180) : `Upstream provider returned HTTP ${status}.`;
}

/**
 * Executes a completion across all eligible endpoints & key pools for a model,
 * with automatic key rotation, cooldown on 429/401/403, and priority failover across providers.
 */
export async function executeDynamicCompletion(opts: {
  model: ModelInfo;
  candidates: Array<{ endpoint: ProviderEndpoint; pool: ResolvedProviderPool }>;
  systemPrompt: string;
  turns: ChatTurn[];
  maxTokens?: number;
  /** When set, the answer is streamed: text reaches this callback as the provider produces it. */
  onDelta?: (text: string) => void;
}): Promise<DynamicCompletionResult> {
  const maxTokens = opts.maxTokens ?? 2048;
  let lastError = `No active provider key is configured for "${opts.model.id}".`;
  const deadline = Date.now() + FIRST_TOKEN_BUDGET_MS;

  for (const { endpoint, pool } of opts.candidates) {
    const keys = pool.keys;
    if (keys.length === 0) continue;

    // For Google Gemini Hydrogen, keep graceful model fallbacks in case of temporary 503 overload.
    const upstreamCandidates =
      pool.kind === 'gemini' && endpoint.upstreamModel === 'gemini-4-hydrogen'
        ? ['gemini-4-hydrogen', 'gemini-3.5-flash', 'gemini-2.5-flash']
        : [endpoint.upstreamModel];

    for (const upstreamModel of upstreamCandidates) {
      const now = Date.now();
      const order = orderKeyAttempts({
        strategy: pool.keyStrategy,
        count: keys.length,
        cursor: providerCursor.get(pool.slug) ?? 0,
        isCoolingDown: (i) => (keyCooldownUntil.get(keys[i]!.key) ?? 0) > now,
        uses: (i) => keyUses.get(keys[i]!.key) ?? 0,
      });

      for (const idx of order) {
        const left = deadline - Date.now();
        if (left < MIN_ATTEMPT_MS) throw new Error(`${lastError} (gave up after trying every fallback)`);
        const spec = keys[idx]!;
        keyUses.set(spec.key, (keyUses.get(spec.key) ?? 0) + 1);
        const out = opts.onDelta
          ? await callSingleUpstreamStream(
              pool,
              spec.key,
              upstreamModel,
              opts.systemPrompt,
              opts.turns,
              maxTokens,
              opts.onDelta,
              Math.min(STREAM_FIRST_TOKEN_MS, left),
            )
          : await callSingleUpstream(pool, spec.key, upstreamModel, opts.systemPrompt, opts.turns, maxTokens, Math.min(CALL_TIMEOUT_MS, left));
        if (out.ok) {
          providerCursor.set(pool.slug, cursorAfterSuccess(pool.keyStrategy, idx, keys.length));
          return {
            text: out.text,
            inputTokens: out.inputTokens,
            outputTokens: out.outputTokens,
            modelId: opts.model.id,
            upstreamModel,
            providerSlug: pool.slug,
          };
        }

        lastError = `HTTP ${out.status}: ${out.message}`;
        if (out.status === 429) {
          const daily = /PerDay|GenerateRequestsPerDay/i.test(out.rawBody);
          keyCooldownUntil.set(spec.key, Date.now() + (daily ? 4 * 60 * 60_000 : 60_000));
          providerCursor.set(pool.slug, (idx + 1) % keys.length);
          continue;
        }
        if (out.status === 401 || out.status === 403) {
          keyCooldownUntil.set(spec.key, Date.now() + 15 * 60_000);
          providerCursor.set(pool.slug, (idx + 1) % keys.length);
          continue;
        }
        // For 500/503/404 move to next upstream model or fallback provider quickly.
        break;
      }
    }
  }

  throw new Error(lastError);
}

// ── Admin Live Provider Probe & Model Discovery ─────────────────────────────

function inferOrgFromId(rawId: string, fallbackOrg: string): string {
  const lower = rawId.toLowerCase();
  if (lower.includes('claude')) return 'Anthropic';
  if (lower.includes('gpt') || lower.startsWith('o1') || lower.startsWith('o3') || lower.startsWith('o4')) return 'OpenAI';
  if (lower.includes('gemini') || lower.includes('gemma')) return 'Google';
  if (lower.includes('deepseek')) return 'DeepSeek';
  if (lower.includes('qwen')) return 'Alibaba';
  if (lower.includes('llama') || lower.includes('muse')) return 'Meta';
  if (lower.includes('grok')) return 'xAI';
  if (lower.includes('mistral') || lower.includes('mixtral')) return 'Mistral';
  if (lower.includes('kimi') || lower.includes('moonshot')) return 'Moonshot';
  if (lower.includes('glm')) return 'Z.ai';
  if (lower.includes('minimax')) return 'MiniMax';
  if (lower.includes('nemotron')) return 'NVIDIA';
  if (lower.includes('mimo')) return 'Xiaomi';
  if (rawId.includes('/')) {
    const prefix = rawId.split('/')[0]!;
    return prefix.charAt(0).toUpperCase() + prefix.slice(1);
  }
  return fallbackOrg;
}

function prettifyModelName(rawId: string): string {
  const tail = rawId.includes('/') ? rawId.split('/').slice(1).join('/') : rawId;
  return tail
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => {
      if (/^(gpt|glm|ai|vl|pro|max|mini|xl)$/i.test(part)) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

function normalizeSuggestedId(upstreamId: string, providerSlug: string): string {
  const cleaned = upstreamId.trim().replace(/^models\//, '').toLowerCase();
  if (/^[a-z0-9._-]+\/[a-z0-9._:-]+$/.test(cleaned)) return cleaned;
  const org = inferOrgFromId(cleaned, providerSlug).toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const safeTail = cleaned.replace(/[^a-z0-9._:-]/g, '-');
  return `${org || providerSlug}/${safeTail}`;
}

function parsePerMillionPrice(perTokenRaw: unknown): number {
  const n = Number(perTokenRaw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // OpenRouter reports USD per single token (e.g. "0.000003"); multiply by 1M.
  const perM = n < 0.01 ? n * 1_000_000 : n;
  return Number(perM.toFixed(4));
}

export async function discoverUpstreamModels(opts: {
  slug: string;
  kind: UpstreamProviderKind;
  baseUrl: string;
  apiKey: string;
}): Promise<{ ok: boolean; status: number; latencyMs: number; models: DiscoveredUpstreamModel[]; error?: string }> {
  const baseUrl = cleanBase(opts.baseUrl);
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);

  try {
    if (opts.kind === 'youcom') {
      // You.com Agents API exposes fixed named agents; probe auth with a tiny dry call.
      const res = await fetch(`${baseUrl}/v1/agents/runs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({ agent: 'express', input: 'ping', stream: false }),
        signal: ctrl.signal,
        cache: 'no-store',
      });
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        return { ok: false, status: res.status, latencyMs, models: [], error: extractErrMsg(raw, res.status) };
      }
      return {
        ok: true,
        status: res.status,
        latencyMs,
        models: [
          {
            upstreamId: 'express',
            suggestedModelId: 'you/express',
            name: 'You.com Express',
            org: 'You.com',
            contextLength: 128_000,
            wholesaleInputUsd: 0.2,
            wholesaleOutputUsd: 0.8,
            isFree: false,
            description: 'Fast search-grounded agent.',
          },
          {
            upstreamId: 'advanced',
            suggestedModelId: 'you/advanced',
            name: 'You.com Advanced',
            org: 'You.com',
            contextLength: 128_000,
            wholesaleInputUsd: 0.8,
            wholesaleOutputUsd: 3.2,
            isFree: false,
            description: 'Multi-step web reasoning agent.',
          },
          {
            upstreamId: 'research',
            suggestedModelId: 'you/research',
            name: 'You.com Research',
            org: 'You.com',
            contextLength: 128_000,
            wholesaleInputUsd: 1.5,
            wholesaleOutputUsd: 6.0,
            isFree: false,
            description: 'Deep citation-backed research agent.',
          },
        ],
      };
    }

    if (opts.kind === 'gemini') {
      const res = await fetch(`${baseUrl}/models?pageSize=100`, {
        headers: { 'x-goog-api-key': opts.apiKey },
        signal: ctrl.signal,
        cache: 'no-store',
      });
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        return { ok: false, status: res.status, latencyMs, models: [], error: extractErrMsg(raw, res.status) };
      }
      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          description?: string;
          inputTokenLimit?: number;
          supportedGenerationMethods?: string[];
        }>;
      };
      const models: DiscoveredUpstreamModel[] = (data.models ?? [])
        .filter((m) => m.name && (!m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')))
        .map((m) => {
          const upstreamId = m.name!.replace(/^models\//, '');
          return {
            upstreamId,
            suggestedModelId: normalizeSuggestedId(upstreamId, 'google'),
            name: m.displayName?.trim() || prettifyModelName(upstreamId),
            org: 'Google',
            contextLength: Number(m.inputTokenLimit ?? 1_000_000),
            wholesaleInputUsd: 0,
            wholesaleOutputUsd: 0,
            isFree: true,
            description: m.description?.slice(0, 200),
          };
        });
      return { ok: true, status: res.status, latencyMs, models };
    }

    if (opts.kind === 'anthropic') {
      const url = anthropicEndpoint(baseUrl, '/models');
      const res = await fetch(url, {
        headers: {
          'x-api-key': opts.apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: ctrl.signal,
        cache: 'no-store',
      });
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        return { ok: false, status: res.status, latencyMs, models: [], error: extractErrMsg(raw, res.status) };
      }
      const data = (await res.json()) as {
        data?: Array<{ id?: string; display_name?: string }>;
      };
      const models: DiscoveredUpstreamModel[] = (data.data ?? [])
        .filter((m) => Boolean(m.id))
        .map((m) => {
          const upstreamId = m.id!;
          return {
            upstreamId,
            suggestedModelId: normalizeSuggestedId(upstreamId, opts.slug),
            name: m.display_name?.trim() || prettifyModelName(upstreamId),
            org: inferOrgFromId(upstreamId, 'Anthropic'),
            contextLength: 200_000,
            wholesaleInputUsd: 0.5,
            wholesaleOutputUsd: 1.5,
            isFree: false,
          };
        });
      return { ok: true, status: res.status, latencyMs, models };
    }

    // OpenAI-compatible (`/models`)
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${opts.apiKey}` },
      signal: ctrl.signal,
      cache: 'no-store',
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const raw = await res.text().catch(() => '');
      return { ok: false, status: res.status, latencyMs, models: [], error: extractErrMsg(raw, res.status) };
    }
    const data = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        owned_by?: string;
        context_length?: number;
        description?: string;
        pricing?: { prompt?: string | number; completion?: string | number };
      }>;
    };
    const models: DiscoveredUpstreamModel[] = (data.data ?? [])
      .filter((m) => Boolean(m.id))
      .map((m) => {
        const upstreamId = m.id!;
        const inUsd = parsePerMillionPrice(m.pricing?.prompt);
        const outUsd = parsePerMillionPrice(m.pricing?.completion);
        const isFree = (inUsd === 0 && outUsd === 0 && Boolean(m.pricing)) || upstreamId.endsWith(':free');
        const fallbackOrg = m.owned_by && m.owned_by !== 'system' ? m.owned_by : opts.slug;
        return {
          upstreamId,
          suggestedModelId: normalizeSuggestedId(upstreamId, opts.slug),
          name: m.name?.trim() || prettifyModelName(upstreamId),
          org: inferOrgFromId(upstreamId, fallbackOrg.charAt(0).toUpperCase() + fallbackOrg.slice(1)),
          contextLength: Number(m.context_length ?? 128_000),
          wholesaleInputUsd: inUsd,
          wholesaleOutputUsd: outUsd,
          isFree,
          description: m.description?.slice(0, 200),
        };
      });
    return { ok: true, status: res.status, latencyMs, models };
  } catch (err) {
    return {
      ok: false,
      status: 504,
      latencyMs: Date.now() - started,
      models: [],
      error: err instanceof Error ? err.message : 'Connection timed out.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeUpstreamProvider(opts: {
  slug: string;
  kind: UpstreamProviderKind;
  baseUrl: string;
  apiKey: string;
}): Promise<ProviderProbeResult> {
  const discovered = await discoverUpstreamModels(opts);
  return {
    ok: discovered.ok,
    status: discovered.status,
    latencyMs: discovered.latencyMs,
    modelsCount: discovered.models.length,
    sampleModels: discovered.models.slice(0, 6).map((m) => m.upstreamId),
    ...(discovered.error ? { error: discovered.error } : {}),
  };
}
