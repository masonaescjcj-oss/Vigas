import { getDb, keySpendThisMonth } from '@vigas/db';
import { authenticateV1Request, v1Json, v1Options } from '@/lib/v1-api';

export function OPTIONS() {
  return v1Options();
}

/** OpenRouter-compatible key info (`GET /v1/key`): label, monthly spend, and remaining limit (USD). */
export async function GET(req: Request) {
  const auth = await authenticateV1Request(req);
  if (!auth.ok) return auth.res;
  const spent = await keySpendThisMonth(getDb(), auth.key.apiKeyId);
  const limit = auth.key.monthlyLimitMicros;
  return v1Json({
    data: {
      label: auth.key.name,
      usage: spent / 1e6,
      limit: limit === null ? null : limit / 1e6,
      limit_remaining: limit === null ? null : Math.max(0, limit - spent) / 1e6,
      limit_reset: 'monthly',
    },
  });
}
