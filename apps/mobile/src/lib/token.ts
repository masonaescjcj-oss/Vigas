import * as kv from '@/lib/kv';

const KEY = 'vigas.session.token';

/** In-memory copy so every API call doesn't hit the keystore. `undefined` = not read yet. */
let cached: string | null | undefined;

export async function getToken(): Promise<string | null> {
  if (cached === undefined) {
    try {
      cached = await kv.getItem(KEY);
    } catch {
      cached = null;
    }
  }
  return cached;
}

export async function setToken(token: string | null): Promise<void> {
  cached = token;
  try {
    if (token) await kv.setItem(KEY, token);
    else await kv.deleteItem(KEY);
  } catch {
    // Keystore unavailable: the session still works for this launch.
  }
}
