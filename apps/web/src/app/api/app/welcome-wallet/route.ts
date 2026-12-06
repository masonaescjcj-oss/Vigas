import { NextResponse } from 'next/server';
import { getDb, getWallet } from '@vigas/db';
import { serverEnv } from '@/lib/env';
import { apiError } from '@/lib/http';
import { clearLegacyPromoCookie, resolveWebAccount } from '@/lib/web-account';

/**
 * Returns the signed-in user's wallet. The welcome credit is part of the Postgres ledger, so this is
 * the same balance the dashboard, the gateway and chat use. Requires the database.
 */
export async function GET(req: Request) {
  const env = serverEnv();
  try {
    const account = await resolveWebAccount(req);
    if (!account) return apiError(401, 'unauthorized', 'Sign in to access your Vigas wallet.');

    const wallet = await getWallet(getDb(), account.accountId, env.topupFeeBps);
    if (!wallet) return apiError(404, 'not_found', 'Wallet not found.');

    const res = NextResponse.json(
      { ...wallet, source: 'postgres', promoCreditMicros: env.signupBonusMicros },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
    clearLegacyPromoCookie(res);
    return res;
  } catch (err) {
    console.error('[api/app/welcome-wallet] wallet lookup failed', err);
    return apiError(503, 'database_unavailable', 'Wallet is temporarily unavailable. Please try again.');
  }
}
