import { findOrCreateExternalUser, getDb } from '@vigas/db';
import { getRequestAuth, readToken } from './auth';
import { serverEnv } from './env';
import { apiError, originMismatch } from './http';
import { PREVIEW_MODE } from './preview';

/** The signed-in caller of a paid feature, and the ledger account their usage is billed to. */
export interface Spender {
  userId: string;
  /** Null when the database is unavailable: nothing can be billed, so only free models may run. */
  accountId: string | null;
}

interface SupabaseIdentity {
  id: string;
  email: string;
  name: string | null;
}

/** Verifies a Supabase access token. Unconfirmed emails are refused: accounts are matched by email. */
async function verifySupabaseBearerUser(req: Request): Promise<SupabaseIdentity | null> {
  const token = readToken(req);
  if (!token || token.via !== 'bearer') return null;
  const env = serverEnv();
  try {
    const res = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token.token}`,
        apikey: env.supabaseAnonKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      email?: string;
      email_confirmed_at?: string | null;
      confirmed_at?: string | null;
      app_metadata?: { provider?: string };
      user_metadata?: { full_name?: string; name?: string };
    };
    const verified = Boolean(data.email_confirmed_at || data.confirmed_at || data.app_metadata?.provider === 'google');
    if (!data.id || !data.email || !verified) return null;
    return {
      id: data.id,
      email: data.email.trim().toLowerCase(),
      name: data.user_metadata?.full_name || data.user_metadata?.name || null,
    };
  } catch {
    return null;
  }
}

/**
 * Accepts a Vigas session (cookie or bearer) or a Supabase bearer token. Returns an error response
 * when neither identifies a user.
 */
export async function resolveSpender(req: Request): Promise<Spender | Response> {
  const auth = await getRequestAuth(req);
  if (auth) {
    if (auth.via === 'cookie' && req.method !== 'GET' && req.method !== 'HEAD') {
      const bad = originMismatch(req);
      if (bad) return bad;
    }
    return { userId: auth.user.id, accountId: auth.user.accountId };
  }

  const identity = await verifySupabaseBearerUser(req);
  if (!identity) return apiError(401, 'unauthorized', 'Please sign in to continue.');
  if (PREVIEW_MODE) return { userId: identity.id, accountId: null };
  try {
    const user = await findOrCreateExternalUser(getDb(), {
      email: identity.email,
      name: identity.name,
      welcomeBonusMicros: serverEnv().signupBonusMicros,
      welcomeReference: 'welcome:youcom',
    });
    return { userId: user.id, accountId: user.accountId };
  } catch (err) {
    console.error('[billing] could not resolve the ledger account', err);
    return { userId: identity.id, accountId: null };
  }
}
