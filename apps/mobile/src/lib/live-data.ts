import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { revalidate } from './remote';

/** How often open screens check the server for changes while the app is in the foreground. */
const POLL_MS = 2 * 60_000;

/**
 * Keeps server data current without a new build: whatever is on screen is refetched when the app
 * returns to the foreground (or the browser tab becomes visible again) and every two minutes while
 * it is open. Data fetched in the last minute is left alone.
 */
export function useLiveData(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => revalidate(), POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onActive = () => {
      revalidate();
      start();
    };

    start();
    const sub = AppState.addEventListener('change', (state) => (state === 'active' ? onActive() : stop()));
    const onVisibility = () => (document.visibilityState === 'visible' ? onActive() : stop());
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      sub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
