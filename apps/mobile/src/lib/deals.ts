import { dealSavingsPercent, type ModelDeal, type ModelListItem } from '@vigas/core';

import { useI18n } from '@/i18n';

import { useAppConfig } from './app-config';
import { useModels } from './models';

export interface DealView {
  model: ModelListItem;
  deal: ModelDeal;
  /** Whole percent saved against the list price; always above 0. */
  pct: number;
  /** The admin's tag in the app's language, or ''. */
  label: string;
}

/**
 * Deals set at /admin/app, joined with the live catalogue so the Vigas price is always the real
 * one. Deals for unknown models, or without a saving, are left out.
 */
export function useDeals(): DealView[] {
  const { deals } = useAppConfig();
  const models = useModels().data?.items ?? [];
  const { lang } = useI18n();
  if (!deals.enabled || deals.items.length === 0) return [];
  const byId = new Map(models.map((m) => [m.id, m]));
  return deals.items.flatMap((deal) => {
    const model = byId.get(deal.modelId);
    if (!model) return [];
    const pct = dealSavingsPercent(deal, model);
    if (pct <= 0) return [];
    return [{ model, deal, pct, label: (deal.label[lang] || deal.label.en).trim() }];
  });
}

/** The deal for one model, if it has one. */
export function useDealFor(modelId: string | undefined): DealView | null {
  const deals = useDeals();
  return modelId ? (deals.find((d) => d.model.id === modelId) ?? null) : null;
}
