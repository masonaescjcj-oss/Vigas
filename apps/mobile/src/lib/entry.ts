import { useSyncExternalStore } from 'react';

import { apiConfigured } from './api';
import { useAppConfig } from './app-config';
import { useSession } from './session';

/**
 * A build without a server (the web demo) can't create accounts, so its sign-up screen offers
 * "Continue to the demo" instead. The pass lives in memory: a reload shows the welcome again.
 */
let demoPass = false;
const listeners = new Set<() => void>();

export function enterDemo() {
  demoPass = true;
  listeners.forEach((l) => l());
}

function useDemoPass(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => demoPass,
    () => demoPass,
  );
}

/** True when the demo pass is the only way in (no server to sign up with). */
export const demoOnly = !apiConfigured;

/**
 * Whether the app is locked behind the welcome and sign-up screens: on when /admin/app asks for
 * an account (the default) and nobody is signed in. `ready` is false until the stored session
 * has been read, so the welcome never flashes for a signed-in user.
 */
export function useAccountGate(): { ready: boolean; locked: boolean } {
  const { ready, token } = useSession();
  const { requireSignIn } = useAppConfig();
  const demo = useDemoPass();
  return { ready, locked: requireSignIn && !token && !demo };
}
