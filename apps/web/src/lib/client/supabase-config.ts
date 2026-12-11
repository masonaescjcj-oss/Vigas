/**
 * Public Supabase settings shared by vigas.app and vigas.app/chat.
 *
 * Both apps run on the same origin and use the same project with supabase-js's default storage key,
 * so a session created on /signin is picked up by /chat and vice versa — one account, one sign-in.
 * Dependency-free on purpose: the header imports it without pulling supabase-js into every page.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://jasgepmskcsyvqoesocc.supabase.co';

/** Publishable (anon) key — safe in the browser; row-level security and RPC checks guard the data. */
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_m-HAN3dCgDJpgQ_L3WO1hQ_y1CWihK9';

/** supabase-js default: `sb-<project-ref>-auth-token` (the Expo chat app uses the same key in localStorage). */
export const SUPABASE_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

/** Public OpenAI-compatible endpoint shown in quickstarts. */
export const API_BASE_URL = 'https://vigas.app/api/v1';

/** True when a (possibly expired) Supabase session is stored in this browser. Cheap; no network. */
export function hasStoredSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(SUPABASE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { access_token?: string; refresh_token?: string } | null;
    return Boolean(parsed?.refresh_token || parsed?.access_token);
  } catch {
    return false;
  }
}

/** Reads the email of the locally cached Supabase session (UI navigation hint only; never for auth). */
export function getStoredSessionEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: { email?: string } } | null;
    const email = parsed?.user?.email?.trim().toLowerCase();
    return email || null;
  } catch {
    return null;
  }
}

export interface StoredSessionSnapshot {
  id: string;
  email: string;
  name: string | null;
  accessToken: string;
}

/**
 * Synchronously reads the locally stored Supabase session metadata so client consoles can render
 * immediately (0ms) while revalidating live data in the background. Never grants server access.
 */
export function getStoredSessionSnapshot(): StoredSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      access_token?: string;
      user?: {
        id?: string;
        email?: string;
        user_metadata?: { full_name?: string; name?: string };
      };
    } | null;
    const id = parsed?.user?.id;
    const email = parsed?.user?.email?.trim();
    const accessToken = parsed?.access_token;
    if (!id || !email || !accessToken) return null;
    const name =
      (typeof parsed.user?.user_metadata?.full_name === 'string' && parsed.user.user_metadata.full_name) ||
      (typeof parsed.user?.user_metadata?.name === 'string' && parsed.user.user_metadata.name) ||
      null;
    return { id, email, name, accessToken };
  } catch {
    return null;
  }
}
