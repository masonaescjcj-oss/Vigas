import { describe, expect, it } from 'vitest';
import { cursorAfterSuccess, isKeyRotationStrategy, orderKeyAttempts } from '../src';

const none = () => false;

describe('orderKeyAttempts', () => {
  it('returns nothing for an empty pool', () => {
    expect(orderKeyAttempts({ strategy: 'random', count: 0, cursor: 0, isCoolingDown: none })).toEqual([]);
  });

  it('sticky and round_robin start at the cursor', () => {
    expect(orderKeyAttempts({ strategy: 'sticky', count: 4, cursor: 2, isCoolingDown: none })).toEqual([2, 3, 0, 1]);
    expect(orderKeyAttempts({ strategy: 'round_robin', count: 3, cursor: 5, isCoolingDown: none })).toEqual([2, 0, 1]);
  });

  it('skips keys in cooldown while a healthy key exists', () => {
    const cooling = (i: number) => i === 0 || i === 2;
    expect(orderKeyAttempts({ strategy: 'sequential', count: 4, cursor: 0, isCoolingDown: cooling })).toEqual([1, 3]);
  });

  it('tries every key when all are cooling down', () => {
    expect(orderKeyAttempts({ strategy: 'random', count: 3, cursor: 1, isCoolingDown: () => true })).toEqual([1, 2, 0]);
  });

  it('random is a permutation of the healthy keys and varies with the rng', () => {
    let seed = 7;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const seen = new Set<string>();
    for (let n = 0; n < 50; n += 1) {
      const order = orderKeyAttempts({ strategy: 'random', count: 10, cursor: 0, isCoolingDown: (i) => i === 4, rng });
      expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 5, 6, 7, 8, 9]);
      seen.add(String(order[0]));
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('least_used puts the least used key first, ties in cursor order', () => {
    const uses = [5, 1, 1, 0];
    expect(
      orderKeyAttempts({ strategy: 'least_used', count: 4, cursor: 1, isCoolingDown: none, uses: (i) => uses[i]! }),
    ).toEqual([3, 1, 2, 0]);
  });
});

describe('cursorAfterSuccess', () => {
  it('advances only for round_robin', () => {
    expect(cursorAfterSuccess('round_robin', 2, 3)).toBe(0);
    expect(cursorAfterSuccess('sticky', 2, 3)).toBe(2);
    expect(cursorAfterSuccess('random', 1, 3)).toBe(1);
  });
});

describe('isKeyRotationStrategy', () => {
  it('accepts known strategies only', () => {
    expect(isKeyRotationStrategy('random')).toBe(true);
    expect(isKeyRotationStrategy('shuffle')).toBe(false);
  });
});
