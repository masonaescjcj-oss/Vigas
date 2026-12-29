import { describe, expect, it } from 'vitest';
import {
  appUpdateState,
  compareAppVersions,
  dealListPricesForPercent,
  dealSavingsPercent,
  DEFAULT_APP_CONFIG,
  MAX_DEAL_PERCENT,
  normalizeAppConfig,
} from '../src';

describe('normalizeAppConfig', () => {
  it('fills every default from an empty value', () => {
    const c = normalizeAppConfig(null);
    expect(c.features.chat).toBe(true);
    expect(c.billingNotice.en).toMatch(/managed in your Vigas account/);
    expect(c.announcement.enabled).toBe(false);
  });

  it('keeps stored fields and defaults the rest', () => {
    const c = normalizeAppConfig({ featuredModelIds: ['deepseek/deepseek-v4'], features: { news: false } });
    expect(c.featuredModelIds).toEqual(['deepseek/deepseek-v4']);
    expect(c.features.news).toBe(false);
    expect(c.features.tools).toBe(true);
  });

  it('falls back to defaults on invalid data', () => {
    expect(normalizeAppConfig({ minAppVersion: 'latest' })).toEqual(DEFAULT_APP_CONFIG);
    expect(normalizeAppConfig({ announcement: { route: 'https://evil.example' } })).toEqual(DEFAULT_APP_CONFIG);
  });
});

describe('deals', () => {
  it('defaults to no deals and a required sign-in', () => {
    const c = normalizeAppConfig(null);
    expect(c.deals).toEqual({ enabled: true, items: [] });
    expect(c.requireSignIn).toBe(true);
  });

  it('keeps stored deals with their defaults', () => {
    const c = normalizeAppConfig({
      deals: {
        items: [{ modelId: 'anthropic/claude-fable-5', listInputPerMillionMicros: 15_000_000, listOutputPerMillionMicros: 75_000_000 }],
      },
    });
    expect(c.deals.items[0]).toMatchObject({ modelId: 'anthropic/claude-fable-5', label: { en: '', fa: '' } });
  });

  it('rejects fractional micro-dollar prices', () => {
    const c = normalizeAppConfig({ deals: { items: [{ modelId: 'x', listInputPerMillionMicros: 1.5, listOutputPerMillionMicros: 1 }] } });
    expect(c).toEqual(DEFAULT_APP_CONFIG);
  });

  it('computes the whole percent saved', () => {
    const deal = { listInputPerMillionMicros: 10_000_000, listOutputPerMillionMicros: 30_000_000 };
    expect(dealSavingsPercent(deal, { inputPerMillionMicros: 6_000_000, outputPerMillionMicros: 18_000_000 })).toBe(40);
    expect(dealSavingsPercent(deal, { inputPerMillionMicros: 10_000_000, outputPerMillionMicros: 30_000_000 })).toBe(0);
    expect(
      dealSavingsPercent(
        { listInputPerMillionMicros: 0, listOutputPerMillionMicros: 0 },
        { inputPerMillionMicros: 1, outputPerMillionMicros: 1 },
      ),
    ).toBe(0);
  });
});

describe('app versions', () => {
  it('compares dotted versions', () => {
    expect(compareAppVersions('1.2', '1.2.0')).toBe(0);
    expect(compareAppVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareAppVersions('0.9', '1.0')).toBe(-1);
  });

  it('reports required and available updates', () => {
    const c = normalizeAppConfig({ minAppVersion: '1.1.0', latestAppVersion: '1.3.0' });
    expect(appUpdateState(c, '1.0.5')).toBe('required');
    expect(appUpdateState(c, '1.2.0')).toBe('available');
    expect(appUpdateState(c, '1.3.0')).toBe('ok');
  });

  it('turns a percent off into list prices, capped at 90%', () => {
    const ours = { inputPerMillionMicros: 1_800_000, outputPerMillionMicros: 9_000_000 };
    for (const pct of [1, 7, 37, 44, 66, 89, 90]) {
      expect(dealSavingsPercent(dealListPricesForPercent(ours, pct), ours)).toBe(pct);
    }
    expect(dealSavingsPercent(dealListPricesForPercent(ours, 99), ours)).toBe(MAX_DEAL_PERCENT);
    expect(dealListPricesForPercent(ours, 50)).toEqual({ listInputPerMillionMicros: 3_600_000, listOutputPerMillionMicros: 18_000_000 });
  });
});
