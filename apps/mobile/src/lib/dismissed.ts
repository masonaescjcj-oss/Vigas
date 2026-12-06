import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';

/** Remembers which remote announcements the user closed (by announcement id). */
const KEY = 'vigas.dismissed';
let dismissed = new Set<string>();
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function loadOnce() {
  if (loaded) return;
  loaded = true;
  SecureStore.getItemAsync(KEY)
    .then((raw) => {
      if (!raw) return;
      const ids = JSON.parse(raw) as unknown;
      if (Array.isArray(ids)) {
        dismissed = new Set([...dismissed, ...ids.filter((x): x is string => typeof x === 'string')]);
        emit();
      }
    })
    .catch(() => undefined);
}

export function dismiss(id: string) {
  dismissed = new Set([...dismissed, id]);
  emit();
  SecureStore.setItemAsync(KEY, JSON.stringify([...dismissed].slice(-20))).catch(() => undefined);
}

export function useDismissed(id: string): boolean {
  useEffect(loadOnce, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => dismissed.has(id),
    () => dismissed.has(id),
  );
}
