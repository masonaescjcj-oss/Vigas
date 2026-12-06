/**
 * Order in which a provider's API keys are tried for one request.
 * Shared by the web dynamic router; the gateway's KeyPool implements the same strategies.
 *
 * - sticky / sequential: keep using the current key until it fails, then move on.
 * - round_robin: start at the cursor and advance it after every success.
 * - random: a fresh random order on every request (spreads load across e.g. 10 AI Studio keys).
 * - least_used: the key with the fewest requests so far goes first.
 *
 * Keys in cooldown are skipped while at least one key is healthy; if every key is cooling
 * down they are all tried in cursor order rather than failing outright.
 */
export type KeyRotationStrategy = 'sticky' | 'round_robin' | 'random' | 'sequential' | 'least_used';

export const KEY_ROTATION_STRATEGIES: readonly KeyRotationStrategy[] = [
  'random',
  'round_robin',
  'least_used',
  'sticky',
  'sequential',
];

export function isKeyRotationStrategy(value: unknown): value is KeyRotationStrategy {
  return typeof value === 'string' && (KEY_ROTATION_STRATEGIES as readonly string[]).includes(value);
}

export interface KeyOrderInput {
  strategy: KeyRotationStrategy;
  count: number;
  /** Index of the key the pool currently points at. */
  cursor: number;
  /** True while the key at this index is cooling down after a 429/401/403. */
  isCoolingDown: (index: number) => boolean;
  /** Requests sent with the key at this index (least_used only). */
  uses?: (index: number) => number;
  rng?: () => number;
}

export function orderKeyAttempts(input: KeyOrderInput): number[] {
  const { count } = input;
  if (count <= 0) return [];
  const start = ((Math.trunc(input.cursor) % count) + count) % count;
  const fromCursor: number[] = [];
  for (let offset = 0; offset < count; offset += 1) fromCursor.push((start + offset) % count);

  const healthy = fromCursor.filter((i) => !input.isCoolingDown(i));
  if (healthy.length === 0) return fromCursor;

  switch (input.strategy) {
    case 'random': {
      const rng = input.rng ?? Math.random;
      const out = [...healthy];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    }
    case 'least_used': {
      const uses = input.uses ?? (() => 0);
      // Array.prototype.sort is stable, so ties keep cursor order.
      return [...healthy].sort((a, b) => uses(a) - uses(b));
    }
    default:
      return healthy;
  }
}

/** Where the cursor should point after a successful call with key `index`. */
export function cursorAfterSuccess(strategy: KeyRotationStrategy, index: number, count: number): number {
  if (count <= 0) return 0;
  return strategy === 'round_robin' ? (index + 1) % count : index;
}
