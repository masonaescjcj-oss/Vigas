import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small persistent key/value store: the Android keystore (SecureStore) in the app, and the
 * browser's localStorage in the web build (SecureStore has no web implementation).
 */
const web = Platform.OS === 'web';

function local(): Storage | null {
  try {
    return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
  } catch {
    return null; // Private mode or storage blocked.
  }
}

export async function getItem(key: string): Promise<string | null> {
  if (web) return local()?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  if (web) {
    local()?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string): Promise<void> {
  if (web) {
    local()?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
