import { getAccount, getDb } from '@vigas/db';
import { authenticateV1Request, v1Json, v1Options } from '@/lib/v1-api';

export function OPTIONS() {
  return v1Options();
}

/** Account credits endpoint (`GET /v1/credits`) authenticated by Vigas API key. */
export async function GET(req: Request) {
  const auth = await authenticateV1Request(req);
  if (!auth.ok) return auth.res;
  const account = await getAccount(getDb(), auth.key.accountId);
  return v1Json({
    balance_usd: (account?.balanceMicros ?? 0) / 1e6,
    lifetime_topup_usd: (account?.lifetimeTopupMicros ?? 0) / 1e6,
  });
}
