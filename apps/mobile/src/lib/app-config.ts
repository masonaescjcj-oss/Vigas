import { appUpdateState, DEFAULT_APP_CONFIG, type AppRemoteConfig, type AppUpdateState } from '@vigas/core';
import Constants from 'expo-constants';

import { api, apiConfigured } from './api';
import { demoAppConfig } from './fallback';
import { useRemote } from './remote';

export const APP_CONFIG_KEY = 'app-config';

/** Version of this build, from app.json. */
export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';

/**
 * Remote config edited on the website at /admin/app (notices, pinned models, switches).
 * Falls back to the defaults when the server can't be reached, so the app never blocks on it.
 */
export function useAppConfig(): AppRemoteConfig {
  const remote = useRemote(APP_CONFIG_KEY, () => api.config(), {
    fallback: () => ({ config: apiConfigured ? DEFAULT_APP_CONFIG : demoAppConfig(), updatedAt: null }),
  });
  return remote.data?.config ?? DEFAULT_APP_CONFIG;
}

export function useUpdateState(): AppUpdateState {
  return appUpdateState(useAppConfig(), APP_VERSION);
}
