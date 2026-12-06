import type { NextResponse } from 'next/server';
import { findOrCreateExternalUser, getAccount, getDb } from '@vigas/db';
import { getRequestAuth, readToken } from './auth';
import { serverEnv } from './env';

/**
 * Cookie of the removed client-side promo wallet. Responses expire it so browsers that still hold
 * it drop it. Balances no longer live in cookies.
 */
const LEGACY_PROMO_WALLET_COOKIE = 'vigas_promo_wallet';

export interface WebAccount {
  userId: string;
  accountId: string;
  /** Lifetime top-ups in micros. Zero means the account still spends only its welcome credit. */
  lifetimeTopupMicros: number;
}

export function clearLegacyPromoCookie(res: NextResponse): void {
  res.cookies.set(LEGACY_PROMO_WALLET_COOKIE, '', { path: '/', maxAge: 0, sameSite: 'lax' });
}

export interface VerifiedWebUser {
  id: string;
  email: string;
  name: string | null;
}

/** Verifies a Supabase access token against Supabase Auth `/auth/v1/user`. */
export async function verifySupabaseBearerUser(req: Request): Promise<VerifiedWebUser | null> {
  const tokenInfo = readToken(req);
  if (!tokenInfo || tokenInfo.via !== 'bearer') return null;
  const env = serverEnv();
  try {
    const res = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenInfo.token}`,
        apikey: env.supabaseAnonKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      id?: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    } | null;
    if (!data?.id || !data?.email) return null;
    const name =
      (typeof data.user_metadata?.full_name === 'string' && data.user_metadata.full_name.trim()) ||
      (typeof data.user_metadata?.name === 'string' && data.user_metadata.name.trim()) ||
      null;
    return {
      id: data.id,
      email: data.email.trim().toLowerCase(),
      name,
    };
  } catch {
    return null;
  }
}

/**
 * The billing account behind a web or app request. A Postgres session wins. A Supabase-verified
 * bearer user without one gets a Postgres user and account, and the welcome credit is granted once,
 * in the ledger. So every balance lives in Postgres, where reservations and settlements are atomic.
 * Returns null when the request has no valid identity. Throws when the database is unreachable.
 */
export async function resolveWebAccount(req: Request): Promise<WebAccount | null> {
  const db = getDb();
  let userId: string;
  let accountId: string;

  const pgAuth = await getRequestAuth(req);
  if (pgAuth) {
    userId = pgAuth.user.id;
    accountId = pgAuth.user.accountId;
  } else {
    const supa = await verifySupabaseBearerUser(req);
    if (!supa) return null;
    const user = await findOrCreateExternalUser(db, {
      email: supa.email,
      name: supa.name,
      welcomeBonusMicros: serverEnv().signupBonusMicros,
      welcomeReference: 'welcome:supabase',
    });
    userId = user.id;
    accountId = user.accountId;
  }

  const account = await getAccount(db, accountId);
  return { userId, accountId, lifetimeTopupMicros: account?.lifetimeTopupMicros ?? 0 };
}
