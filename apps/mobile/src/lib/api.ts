import { ApiError, VigasApi } from '@vigas/api-client';
import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';

import { tr } from '@/i18n';

import { getToken } from './token';

/**
 * Base URL of the Vigas website/API, e.g. `http://10.0.2.2:3000` for the Android emulator.
 * The web test build (EXPO_PUBLIC_WEB_SAME_ORIGIN_API=1) calls its own origin, whose host forwards
 * `/api/*` to vigas.app, so the browser needs no cross-origin access to the API.
 */
const sameOriginApi =
  Platform.OS === 'web' && process.env.EXPO_PUBLIC_WEB_SAME_ORIGIN_API === '1' && typeof window !== 'undefined';
export const API_URL = sameOriginApi
  ? window.location.origin
  : (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

/** Without an API URL every screen runs on the bundled demo data. */
export const apiConfigured = API_URL.length > 0;

/** Public site used for share links. The app has no purchase flow (store rules). */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || API_URL || 'https://vigas.app').trim().replace(/\/+$/, '');

/** Shared Supabase project for one-account SSO across web, /chat, and mobile. */
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jasgepmskcsyvqoesocc.supabase.co').trim().replace(/\/+$/, '');

export const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_m-HAN3dCgDJpgQ_L3WO1hQ_y1CWihK9').trim();

/**
 * `expo/fetch` streams response bodies, which `api.chat` needs for token-by-token output. It's wrapped
 * so it's never invoked as a method of the client (on web it is `window.fetch`, which rejects a foreign `this`).
 */
export const api = new VigasApi({ baseUrl: API_URL, getToken, fetch: (input, init) => expoFetch(input, init) });

export { ApiError };

export class OfflineError extends Error {
  constructor(message = 'Vigas is unreachable right now.') {
    super(message);
  }
}

/** Rejects after `ms` so a dead server never leaves a screen spinning. */
export function withTimeout<T>(promise: Promise<T>, ms = 15_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new OfflineError('The request timed out.')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * True when the request never reached Vigas: no internet, DNS could not resolve the host (often a VPN
 * or private DNS setting), the connection dropped. `expo/fetch` reports these as plain errors such as
 * "fetch failed: java.net.UnknownHostException: Unable to resolve host …".
 */
export function isNetworkError(e: unknown): boolean {
  if (e instanceof ApiError) return false;
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? '');
  return /UnknownHost|resolve host|fetch failed|Network request failed|network ?error|ECONN|ENOTFOUND|EAI_AGAIN|SocketTimeout|ConnectException|SSLHandshake|connection (?:reset|refused|abort)|Failed to connect|timed? ?out/i.test(
    msg,
  );
}

export function isUnauthorized(e: unknown): boolean {
  return e instanceof ApiError && e.status === 401;
}

/** Human-readable message for any error thrown by the API layer. */
export function errorMessage(e: unknown): string {
  if (!apiConfigured) return tr('No server configured. Set EXPO_PUBLIC_API_URL to connect to Vigas.');
  if (e instanceof ApiError) {
    if (e.status === 401) return tr('Your session has expired. Sign in again.');
    if (e.status === 402 || e.code === 'insufficient_credits') return tr('Not enough credits for this request.');
    if (e.status === 429) return tr('Slow down a little — too many requests.');
    if (e.code === 'upstream_error') return tr('The model couldn’t answer right now. Try again or pick another model.');
    if (e.code === 'no_available_endpoint') return tr('This model isn’t available right now. Pick another model.');
    // Server-side faults (database down, misconfigured, preview mode) carry technical messages that
    // mean nothing to the user; say plainly that it is on our side and to retry.
    if (e.status >= 500) return tr('Vigas is having a problem on our side. Please try again in a few minutes.');
    return e.message || tr('Request failed ({status}).', { status: e.status });
  }
  if (e instanceof OfflineError) return tr(e.message);
  if (isNetworkError(e)) return tr('Couldn’t reach Vigas. Check your internet, VPN or private DNS, then try again.');
  if (e instanceof Error && e.message) return e.message;
  return tr('Couldn’t reach Vigas. Check your connection and try again.');
}
