import type { ModelListItem } from './app-api';

/**
 * Models paid for out of the $5 welcome bonus and shown first as "free with bonus", in this order.
 * They are billed normally (at BONUS_MODEL_PRICE_MULTIPLIER × list price), so the bonus is spent on them.
 */
export const BONUS_MODEL_IDS = ['google/gemini-4-hydrogen', 'you/express'] as const;

/** Retail price of a bonus model relative to its list price. */
export const BONUS_MODEL_PRICE_MULTIPLIER = 3.5;

export const isBonusModel = (id: string): boolean => (BONUS_MODEL_IDS as readonly string[]).includes(id);

/** `:free` duplicates of bonus models are not offered in pickers: the bonus versions replace them. */
export const isHiddenFromPicker = (id: string): boolean => id.endsWith(':free');

export type ModelGroupId = 'bonus' | 'budget' | 'balanced' | 'frontier';

export interface ModelGroup {
  id: ModelGroupId;
  /** English label; clients translate it. */
  label: string;
  models: ModelListItem[];
}

const GROUP_LABELS: Record<ModelGroupId, string> = {
  bonus: 'Free with your bonus',
  budget: 'Budget',
  balanced: 'Balanced',
  frontier: 'Frontier',
};

/** Output price thresholds per 1M tokens, in micro-dollars. */
const BUDGET_MAX_OUT = 1_000_000;
const BALANCED_MAX_OUT = 10_000_000;

const byPrice = (a: ModelListItem, b: ModelListItem) =>
  a.outputPerMillionMicros - b.outputPerMillionMicros ||
  a.inputPerMillionMicros - b.inputPerMillionMicros ||
  a.name.localeCompare(b.name);

/**
 * Orders models for a picker: the bonus models first (in BONUS_MODEL_IDS order), then the rest by
 * price tier, cheapest first. `vigas/auto` is not part of the list; pickers show it above the groups.
 */
export function groupModelsForPicker(models: readonly ModelListItem[]): ModelGroup[] {
  const visible = models.filter((m) => !isHiddenFromPicker(m.id));
  const bonus = BONUS_MODEL_IDS.map((id) => visible.find((m) => m.id === id)).filter((m): m is ModelListItem => Boolean(m));
  const rest = visible.filter((m) => !isBonusModel(m.id)).sort(byPrice);
  const groups: ModelGroup[] = [
    { id: 'bonus', label: GROUP_LABELS.bonus, models: bonus },
    { id: 'budget', label: GROUP_LABELS.budget, models: rest.filter((m) => m.outputPerMillionMicros <= BUDGET_MAX_OUT) },
    {
      id: 'balanced',
      label: GROUP_LABELS.balanced,
      models: rest.filter((m) => m.outputPerMillionMicros > BUDGET_MAX_OUT && m.outputPerMillionMicros <= BALANCED_MAX_OUT),
    },
    { id: 'frontier', label: GROUP_LABELS.frontier, models: rest.filter((m) => m.outputPerMillionMicros > BALANCED_MAX_OUT) },
  ];
  return groups.filter((g) => g.models.length > 0);
}
