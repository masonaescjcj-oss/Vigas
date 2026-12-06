import { describe, expect, it } from 'vitest';
import { appUpdateState, compareAppVersions, DEFAULT_APP_CONFIG, normalizeAppConfig } from '../src';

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
});
