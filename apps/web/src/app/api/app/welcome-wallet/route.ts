import { NextResponse } from 'next/server';
import { getDb, getWallet } from '@vigas/db';
import { resolveSpender } from '@/lib/billing-account';
import { serverEnv } from '@/lib/env';
import { apiError } from '@/lib/http';

/**
 * The ledger wallet of the signed-in user, for clients that hold a Supabase token rather than a
 * Vigas session. A first visit creates the account with the welcome credit.
 */
export async function GET(req: Request) {
  const spender = await resolveSpender(req);
  if (spender instanceof Response) return spender;

  const env = serverEnv();
  const wallet = spender.accountId
    ? await getWallet(getDb(), spender.accountId, env.topupFeeBps).catch(() => null)
    : null;
  if (!wallet) return apiError(503, 'billing_unavailable', 'Your wallet is temporarily unavailable.');
  return NextResponse.json(
    { ...wallet, source: 'postgres', promoCreditMicros: env.signupBonusMicros },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
