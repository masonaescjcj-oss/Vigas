'use client';

import { useState, type ReactNode } from 'react';
import { DEFAULT_APP_CONFIG, type AppConfigResponse, type AppRemoteConfig } from '@vigas/core';
import { adminFetch } from '@/lib/client/admin-fetch';

interface ModelOption {
  id: string;
  name: string;
  org: string;
}

const FEATURE_LABELS: Array<{ key: keyof AppRemoteConfig['features']; label: string }> = [
  { key: 'chat', label: 'Chat' },
  { key: 'ranks', label: 'Ranks' },
  { key: 'news', label: 'News' },
  { key: 'tools', label: 'Tools' },
  { key: 'apiKeys', label: 'API keys' },
];

function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="card adm-form-card">
      <div>
        <h2 style={{ margin: 0, fontSize: 17 }}>{title}</h2>
        {hint ? <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--vg-ink3)', lineHeight: 1.55 }}>{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

/**
 * Editor for the mobile apps' remote config. Saved values reach installed apps within a minute,
 * without a store release.
 */
export function AppConfigManager({ initial, models }: { initial: AppConfigResponse; models: ModelOption[] }) {
  const [config, setConfig] = useState<AppRemoteConfig>(initial.config);
  const [updatedAt, setUpdatedAt] = useState(initial.updatedAt);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pick, setPick] = useState('');

  const patch = <K extends keyof AppRemoteConfig>(key: K, value: AppRemoteConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));

  const modelName = (id: string) => models.find((m) => m.id === id)?.name ?? id;

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await adminFetch('/api/admin/app-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<AppConfigResponse> & { error?: { message?: string } };
      if (!res.ok || !data.config) {
        setMessage({ ok: false, text: data.error?.message ?? 'Save failed.' });
        return;
      }
      setConfig(data.config);
      setUpdatedAt(data.updatedAt ?? null);
      setMessage({ ok: true, text: 'Saved. Installed apps pick this up within about a minute.' });
    } catch {
      setMessage({ ok: false, text: 'Network error. Nothing was saved.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="adm-status-strip">
        <div className="adm-status-meta" style={{ fontSize: 13.5, color: 'var(--vg-ink2)' }}>
          Served to the Android and iOS apps at <code className="mn">/api/app/config</code>.{' '}
          {updatedAt ? `Last saved ${new Date(updatedAt).toLocaleString()}.` : 'Not saved yet: apps use the defaults.'}
        </div>
        <div className="adm-status-actions" style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn gh" onClick={() => setConfig(DEFAULT_APP_CONFIG)} disabled={busy}>
            Reset to defaults
          </button>
          <button type="button" className="btn key" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      {message ? (
        <div
          role="status"
          className="card"
          style={{ padding: '10px 14px', fontSize: 13.5, color: message.ok ? 'var(--vg-green, #3EE39B)' : 'var(--vg-orange-text)' }}
        >
          {message.text}
        </div>
      ) : null}

      <Section
        title="Wallet notice"
        hint="The apps have no top-up or checkout. Google Play and the App Store reject apps that sell credits outside their billing or link to an outside payment page, so keep this text neutral: say where the account is managed, with no price, button or call to buy."
      >
        <div className="adm-form-grid">
          <label className="adm-field">
            <span>English</span>
            <textarea
              className="adm-input"
              rows={3}
              value={config.billingNotice.en}
              onChange={(e) => patch('billingNotice', { ...config.billingNotice, en: e.target.value })}
            />
          </label>
          <label className="adm-field">
            <span>فارسی</span>
            <textarea
              className="adm-input"
              rows={3}
              dir="rtl"
              value={config.billingNotice.fa}
              onChange={(e) => patch('billingNotice', { ...config.billingNotice, fa: e.target.value })}
            />
          </label>
        </div>
      </Section>

      <Section
        title="Most used on Vigas API"
        hint="Models pinned on the Ranks screen next to the leaderboard. Use it for the models that sell best through the API, even if they do not rank high."
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {config.featuredModelIds.length === 0 ? (
            <span style={{ fontSize: 13, color: 'var(--vg-ink3)' }}>None pinned. The app falls back to the cheapest popular models.</span>
          ) : (
            config.featuredModelIds.map((id, i) => (
              <span key={id} className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="mn" style={{ fontSize: 11, color: 'var(--vg-ink3)' }}>{i + 1}</span>
                {modelName(id)}
                <button
                  type="button"
                  aria-label={`Move ${modelName(id)} up`}
                  disabled={i === 0}
                  onClick={() => {
                    const next = [...config.featuredModelIds];
                    [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                    patch('featuredModelIds', next);
                  }}
                  style={{ border: 0, background: 'transparent', color: 'inherit', padding: 0 }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${modelName(id)}`}
                  onClick={() => patch('featuredModelIds', config.featuredModelIds.filter((x) => x !== id))}
                  style={{ border: 0, background: 'transparent', color: 'inherit', padding: 0 }}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="adm-input" style={{ flex: 1, minWidth: 220 }} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a model…</option>
            {models
              .filter((m) => !config.featuredModelIds.includes(m.id))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.org}
                </option>
              ))}
          </select>
          <button
            type="button"
            className="btn gh"
            disabled={!pick || config.featuredModelIds.length >= 12}
            onClick={() => {
              patch('featuredModelIds', [...config.featuredModelIds, pick]);
              setPick('');
            }}
          >
            Pin model
          </button>
        </div>
        <label className="adm-field">
          <span>Default model for a new chat</span>
          <select className="adm-input" value={config.defaultChatModel} onChange={(e) => patch('defaultChatModel', e.target.value)}>
            <option value="">Server default (vigas/auto)</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.org}
              </option>
            ))}
          </select>
        </label>
      </Section>

      <Section title="Announcement" hint="A banner on the home screen. Change the id to show it again to people who dismissed it.">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <Check checked={config.announcement.enabled} onChange={(v) => patch('announcement', { ...config.announcement, enabled: v })}>
            Show announcement
          </Check>
        </div>
        <div className="adm-form-grid">
          <label className="adm-field">
            <span>Id</span>
            <input
              className="adm-input"
              value={config.announcement.id}
              onChange={(e) => patch('announcement', { ...config.announcement, id: e.target.value })}
            />
          </label>
          <label className="adm-field">
            <span>Tone</span>
            <select
              className="adm-input"
              value={config.announcement.tone}
              onChange={(e) => patch('announcement', { ...config.announcement, tone: e.target.value as AppRemoteConfig['announcement']['tone'] })}
            >
              <option value="info">Info</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
            </select>
          </label>
          <label className="adm-field">
            <span>English</span>
            <input
              className="adm-input"
              value={config.announcement.text.en}
              onChange={(e) => patch('announcement', { ...config.announcement, text: { ...config.announcement.text, en: e.target.value } })}
            />
          </label>
          <label className="adm-field">
            <span>فارسی</span>
            <input
              className="adm-input"
              dir="rtl"
              value={config.announcement.text.fa}
              onChange={(e) => patch('announcement', { ...config.announcement, text: { ...config.announcement.text, fa: e.target.value } })}
            />
          </label>
        </div>
        <label className="adm-field">
          <span>Opens in the app (optional path, e.g. /tools or /news/some-slug)</span>
          <input
            className="adm-input"
            value={config.announcement.route}
            onChange={(e) => patch('announcement', { ...config.announcement, route: e.target.value })}
            placeholder="/tools"
          />
        </label>
      </Section>

      <Section title="Sections" hint="Turn a whole section off in the apps without shipping a build.">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {FEATURE_LABELS.map((f) => (
            <Check key={f.key} checked={config.features[f.key]} onChange={(v) => patch('features', { ...config.features, [f.key]: v })}>
              {f.label}
            </Check>
          ))}
        </div>
      </Section>

      <Section title="Versions" hint="Builds below the minimum must update before use. Builds below the latest see a soft update note.">
        <div className="adm-form-grid">
          <label className="adm-field">
            <span>Minimum version</span>
            <input className="adm-input mn" value={config.minAppVersion} onChange={(e) => patch('minAppVersion', e.target.value)} placeholder="1.0.0" />
          </label>
          <label className="adm-field">
            <span>Latest version</span>
            <input className="adm-input mn" value={config.latestAppVersion} onChange={(e) => patch('latestAppVersion', e.target.value)} placeholder="1.2.0" />
          </label>
          <label className="adm-field">
            <span>Google Play URL</span>
            <input
              className="adm-input"
              value={config.storeUrls.android}
              onChange={(e) => patch('storeUrls', { ...config.storeUrls, android: e.target.value })}
              placeholder="https://play.google.com/store/apps/details?id=…"
            />
          </label>
          <label className="adm-field">
            <span>App Store URL</span>
            <input
              className="adm-input"
              value={config.storeUrls.ios}
              onChange={(e) => patch('storeUrls', { ...config.storeUrls, ios: e.target.value })}
              placeholder="https://apps.apple.com/app/…"
            />
          </label>
        </div>
      </Section>

      <Section title="Maintenance" hint="Shows a full-screen notice instead of the app.">
        <Check checked={config.maintenance.enabled} onChange={(v) => patch('maintenance', { ...config.maintenance, enabled: v })}>
          Maintenance mode
        </Check>
        <div className="adm-form-grid">
          <label className="adm-field">
            <span>English</span>
            <input
              className="adm-input"
              value={config.maintenance.message.en}
              onChange={(e) => patch('maintenance', { ...config.maintenance, message: { ...config.maintenance.message, en: e.target.value } })}
            />
          </label>
          <label className="adm-field">
            <span>فارسی</span>
            <input
              className="adm-input"
              dir="rtl"
              value={config.maintenance.message.fa}
              onChange={(e) => patch('maintenance', { ...config.maintenance, message: { ...config.maintenance.message, fa: e.target.value } })}
            />
          </label>
        </div>
      </Section>
    </div>
  );
}
