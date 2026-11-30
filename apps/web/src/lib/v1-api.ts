import { NextResponse } from 'next/server';
import { looksLikeApiKey } from '@vigas/core/server';
import { authenticateApiKey, getDb, type KeyAuth } from '@vigas/db';

export const V1_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, x-api-key, anthropic-version',
  'Access-Control-Expose-Headers': 'X-Vigas-Model, X-Vigas-Provider',
};

export function v1Options(): Response {
  return new Response(null, { status: 204, headers: V1_CORS_HEADERS });
}

export function v1Json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      ...V1_CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export function v1Error(
  status: number,
  message: string,
  type: 'authentication_error' | 'invalid_request_error' | 'rate_limit_error' | 'insufficient_quota' | 'not_found_error' | 'upstream_error' | 'api_error',
  code: string,
  extraHeaders: Record<string, string> = {},
): NextResponse {
  return v1Json({ error: { message, type, code } }, status, extraHeaders);
}

/** Authenticates a customer Vigas API key (`Authorization: Bearer sk-vg-v1-...` or `x-api-key`). */
export async function authenticateV1Request(req: Request): Promise<{ ok: true; key: KeyAuth } | { ok: false; res: NextResponse }> {
  const auth = req.headers.get('authorization') ?? '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const xApiKey = (req.headers.get('x-api-key') ?? '').trim();
  const token = bearer || xApiKey;

  if (!token) {
    return {
      ok: false,
      res: v1Error(
        401,
        'Missing API key. Send it as "Authorization: Bearer sk-vg-v1-…" or "x-api-key: sk-vg-v1-…".',
        'authentication_error',
        'invalid_api_key',
      ),
    };
  }

  if (!looksLikeApiKey(token)) {
    return {
      ok: false,
      res: v1Error(401, 'Invalid Vigas API key format.', 'authentication_error', 'invalid_api_key'),
    };
  }

  if (!process.env.DATABASE_URL) {
    return {
      ok: false,
      res: v1Error(503, 'API key authentication database is not configured.', 'api_error', 'database_unavailable'),
    };
  }

  try {
    const found = await authenticateApiKey(getDb(), token);
    if (!found) {
      return {
        ok: false,
        res: v1Error(401, 'Invalid or revoked API key.', 'authentication_error', 'invalid_api_key'),
      };
    }
    return { ok: true, key: found };
  } catch {
    return {
      ok: false,
      res: v1Error(503, 'Could not verify API key right now.', 'api_error', 'auth_unavailable'),
    };
  }
}

/** Formats USD per token as plain decimal string (OpenRouter / OpenAI style). */
export function perTokenUsdString(microsPerMillion: number): string {
  if (microsPerMillion === 0) return '0';
  return (microsPerMillion / 1e12).toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
}
