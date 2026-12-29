import type { ModelListItem } from '@vigas/core';

import { api } from './api';
import { useAppConfig } from './app-config';
import { fallbackModels } from './fallback';
import { useRemote } from './remote';

export const MODELS_KEY = 'models';

export function useModels() {
  return useRemote(MODELS_KEY, () => api.models(), { fallback: fallbackModels });
}

/**
 * "Most used on Vigas API": the models pinned at /admin/app, in that order. With nothing pinned,
 * the cheapest paid models stand in (what API customers pick most), never ranking order.
 */
export function useFeaturedModels(limit = 6): ModelListItem[] {
  const { featuredModelIds } = useAppConfig();
  const models = useModels().data?.items ?? [];
  if (featuredModelIds.length > 0) {
    const byId = new Map(models.map((m) => [m.id, m]));
    return featuredModelIds.map((id) => byId.get(id)).filter((m): m is ModelListItem => !!m).slice(0, limit);
  }
  return [...models]
    .filter((m) => !m.isFree && m.inputPerMillionMicros > 0)
    .sort((a, b) => a.inputPerMillionMicros + a.outputPerMillionMicros - (b.inputPerMillionMicros + b.outputPerMillionMicros))
    .slice(0, limit);
}
