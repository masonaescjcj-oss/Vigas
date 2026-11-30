'use client';

import { useState } from 'react';
import type { AdminUpstreamProviderRow, UpstreamKeyStrategy, UpstreamProviderKind } from '@vigas/db';
import type { GatewayPoolTelemetry } from '@/lib/admin-gateway';
import type { DiscoveredUpstreamModel } from '@/lib/dynamic-router';
import { adminFetch } from '@/lib/client/admin-fetch';
import { Icon } from '../ui';

interface Props {
  initialProviders: AdminUpstreamProviderRow[];
  initialGateway: { reachable: boolean; pools: Record<string, GatewayPoolTelemetry> };
}

interface ProbeBadge {
  ok: boolean;
  status: number;
  latencyMs: number;
  modelsCount: number;
  error?: string;
}

const PRESETS: Array<{
  label: string;
  slug: string;
  name: string;
  kind: UpstreamProviderKind;
  baseUrl: string;
  keyStrategy: UpstreamKeyStrategy;
  allowedModels: string;
}> = [
  {
    label: 'Google Gemini (Free)',
    slug: 'google',
    name: 'Google Gemini (Free Hydrogen)',
    kind: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyStrategy: 'sticky',
    allowedModels: 'google/gemini-4-hydrogen, google/gemini-4-hydrogen:free',
  },
  {
    label: 'OpenRouter',
    slug: 'openrouter',
    name: 'OpenRouter Multi-Model',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'OpenAI Official',
    slug: 'openai',
    name: 'OpenAI Official',
    kind: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyStrategy: 'sticky',
    allowedModels: '',
  },
  {
    label: 'Anthropic Official',
    slug: 'anthropic',
    name: 'Anthropic Official',
    kind: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    keyStrategy: 'sticky',
    allowedModels: '',
  },
  {
    label: 'DeepSeek',
    slug: 'deepseek',
    name: 'DeepSeek API',
    kind: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'Groq',
    slug: 'groq',
    name: 'Groq Fast Inference',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'Together AI',
    slug: 'together',
    name: 'Together AI',
    kind: 'openai',
    baseUrl: 'https://api.together.xyz/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'xAI (Grok)',
    slug: 'xai',
    name: 'xAI Grok API',
    kind: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    keyStrategy: 'sticky',
    allowedModels: '',
  },
  {
    label: 'Alibaba Qwen',
    slug: 'alibaba',
    name: 'Alibaba DashScope (Qwen)',
    kind: 'openai',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'You.com Agents',
    slug: 'you',
    name: 'You.com Agents Pool',
    kind: 'youcom',
    baseUrl: 'https://api.you.com',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
  {
    label: 'SevenAPI Relay',
    slug: 'sevenapi',
    name: 'SevenAPI Relay',
    kind: 'anthropic',
    baseUrl: 'https://7api.st/v1',
    keyStrategy: 'sticky',
    allowedModels: '',
  },
  {
    label: 'Custom OpenAI Relay',
    slug: 'relay_custom',
    name: 'Custom OpenAI Relay',
    kind: 'openai',
    baseUrl: 'https://api.example.com/v1',
    keyStrategy: 'round_robin',
    allowedModels: '',
  },
];

const STRATEGIES: Array<{ value: UpstreamKeyStrategy; label: string }> = [
  { value: 'sticky', label: 'sticky — Pin user session (Prompt Cache)' },
  { value: 'round_robin', label: 'round_robin — Even rotation (1 → 2 → … → N)' },
  { value: 'random', label: 'random — Random healthy key per request' },
  { value: 'sequential', label: 'sequential — Drain key #1, then #2…' },
  { value: 'least_used', label: 'least_used — Lowest active load & usage' },
];

const KINDS: Array<{ value: UpstreamProviderKind; label: string }> = [
  { value: 'openai', label: 'OpenAI-Compatible (/chat/completions — OpenAI, OpenRouter, DeepSeek, Groq…)' },
  { value: 'anthropic', label: 'Anthropic Messages (/v1/messages — Anthropic, SevenAPI…)' },
  { value: 'gemini', label: 'Google Gemini Native (AIza + AQ. keys)' },
  { value: 'youcom', label: 'You.com Agents API (/v1/agents/runs)' },
];

export function ProvidersManager({ initialProviders, initialGateway }: Props) {
  const [providers, setProviders] = useState(initialProviders);
  const [gateway, setGateway] = useState(initialGateway);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(initialProviders.length === 0);

  // Provider form state
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<UpstreamProviderKind>('openai');
  const [baseUrl, setBaseUrl] = useState('');
  const [keyStrategy, setKeyStrategy] = useState<UpstreamKeyStrategy>('round_robin');
  const [allowedModels, setAllowedModels] = useState('');
  const [publicLabel, setPublicLabel] = useState('vigas-edge');
  const [hidden, setHidden] = useState(true);
  const [enabled, setEnabled] = useState(true);

  // Per-provider bulk key inputs
  const [bulkText, setBulkText] = useState<Record<string, string>>({});
  const [bulkBudget, setBulkBudget] = useState<Record<string, string>>({});
  const [bulkPrefix, setBulkPrefix] = useState<Record<string, string>>({});

  // Live probe results (by provider slug or key ID)
  const [probes, setProbes] = useState<Record<string, ProbeBadge>>({});
  const [testingTarget, setTestingTarget] = useState<string | null>(null);

  // Live model discovery & 1-click importer state
  const [discoverSlug, setDiscoverSlug] = useState<string | null>(null);
  const [discovered, setDiscovered] = useState<DiscoveredUpstreamModel[]>([]);
  const [discoverFilter, setDiscoverFilter] = useState('');
  const [selectedImport, setSelectedImport] = useState<Set<string>>(new Set());
  const [importPricingMode, setImportPricingMode] = useState<'markup' | 'free' | 'fixed'>('markup');
  const [importMarkup, setImportMarkup] = useState('1.25');
  const [importFixedIn, setImportFixedIn] = useState('0.5');
  const [importFixedOut, setImportFixedOut] = useState('1.5');
  const [discoverLoading, setDiscoverLoading] = useState(false);

  async function refresh() {
    const res = await adminFetch('/api/admin/providers');
    if (!res.ok) return;
    const data = (await res.json()) as { providers: AdminUpstreamProviderRow[]; gateway: typeof gateway };
    setProviders(data.providers);
    setGateway(data.gateway);
  }

  function applyPreset(p: (typeof PRESETS)[number]) {
    setSlug(p.slug);
    setName(p.name);
    setKind(p.kind);
    setBaseUrl(p.baseUrl);
    setKeyStrategy(p.keyStrategy);
    setAllowedModels(p.allowedModels);
    setPublicLabel('vigas-edge');
    setHidden(true);
    setEnabled(true);
    setFormOpen(true);
    setError(null);
    setNotice(`Preset "${p.label}" loaded — tap Save Provider, then add API key(s).`);
  }

  function editProvider(p: AdminUpstreamProviderRow) {
    setSlug(p.slug);
    setName(p.name);
    setKind(p.kind);
    setBaseUrl(p.baseUrl);
    setKeyStrategy(p.keyStrategy);
    setAllowedModels(p.allowedModels?.join(', ') ?? '');
    setPublicLabel(p.publicLabel);
    setHidden(p.hidden);
    setEnabled(p.enabled);
    setFormOpen(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveProvider(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const modelsList = allowedModels
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await adminFetch('/api/admin/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          name,
          kind,
          baseUrl,
          keyStrategy,
          allowedModels: modelsList.length ? modelsList : null,
          hidden,
          publicLabel,
          enabled,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string }; reload?: { reloaded?: boolean } };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not save provider.');
        return;
      }
      await refresh();
      setNotice(
        `Provider "${slug}" saved${data.reload?.reloaded ? ' and hot-reloaded in gateway.' : ' and synced with live chat router.'}`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteProvider(targetSlug: string) {
    if (!confirm(`Delete provider "${targetSlug}" and all of its stored keys?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`/api/admin/providers?slug=${encodeURIComponent(targetSlug)}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Delete failed.');
        return;
      }
      if (discoverSlug === targetSlug) setDiscoverSlug(null);
      await refresh();
      setNotice(`Deleted provider "${targetSlug}".`);
    } finally {
      setBusy(false);
    }
  }

  async function addBulkKeys(providerSlug: string) {
    const rawKeys = (bulkText[providerSlug] ?? '').trim();
    if (!rawKeys) {
      setError('Paste one or more API keys first (separated by newline, comma, or /).');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const budgetStr = (bulkBudget[providerSlug] ?? '').trim();
      const budgetUsd = budgetStr ? Number(budgetStr) : null;
      const res = await adminFetch('/api/admin/providers/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerSlug,
          rawKeys,
          labelPrefix: (bulkPrefix[providerSlug] ?? '').trim() || undefined,
          budgetUsd: Number.isFinite(budgetUsd) && (budgetUsd ?? 0) > 0 ? budgetUsd : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        added?: number;
        skipped?: number;
        reload?: { reloaded?: boolean };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not add keys.');
        return;
      }
      setBulkText((prev) => ({ ...prev, [providerSlug]: '' }));
      await refresh();
      setNotice(
        `Added ${data.added ?? 0} key(s) to "${providerSlug}" (${data.skipped ?? 0} duplicate skipped)${data.reload?.reloaded ? ' — live in gateway!' : ' — active now.'}`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleKey(id: string, nextEnabled: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch('/api/admin/providers/keys', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled: nextEnabled }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Could not update key.');
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeKey(id: string) {
    if (!confirm('Remove this upstream API key permanently?')) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`/api/admin/providers/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Could not remove key.');
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function testConnection(target: { providerSlug?: string; keyId?: string }) {
    const id = target.keyId ?? `provider:${target.providerSlug}`;
    setTestingTarget(id);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<Omit<ProbeBadge, 'error'>> & {
        keyLabel?: string;
        providerSlug?: string;
        error?: { message?: string } | string;
      };
      const errStr = typeof data.error === 'string' ? data.error : data.error?.message;
      if (!res.ok) {
        setError(errStr ?? 'Connection test failed.');
        setProbes((prev) => ({
          ...prev,
          [id]: { ok: false, status: res.status, latencyMs: 0, modelsCount: 0, error: errStr },
        }));
        return;
      }
      setProbes((prev) => ({
        ...prev,
        [id]: {
          ok: Boolean(data.ok),
          status: data.status ?? 200,
          latencyMs: data.latencyMs ?? 0,
          modelsCount: data.modelsCount ?? 0,
          error: errStr,
        },
      }));
      if (data.ok) {
        setNotice(
          `Connection OK (${data.keyLabel ?? data.providerSlug}) · HTTP ${data.status} · ${data.latencyMs}ms · ${data.modelsCount} model(s) visible.`,
        );
      } else {
        setError(`Probe failed for ${data.keyLabel ?? data.providerSlug}: HTTP ${data.status} — ${errStr ?? 'Auth or endpoint error.'}`);
      }
    } finally {
      setTestingTarget(null);
    }
  }

  async function openDiscoverModels(providerSlug: string) {
    setDiscoverSlug(providerSlug);
    setDiscoverLoading(true);
    setDiscoverFilter('');
    setDiscovered([]);
    setSelectedImport(new Set());
    setError(null);
    try {
      const res = await adminFetch('/api/admin/providers/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerSlug }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        models?: DiscoveredUpstreamModel[];
        error?: { message?: string } | string;
      };
      const errStr = typeof data.error === 'string' ? data.error : data.error?.message;
      if (!res.ok || !data.ok) {
        setError(errStr ?? `Could not fetch models from "${providerSlug}".`);
        return;
      }
      const list = data.models ?? [];
      setDiscovered(list);
      setNotice(`Fetched ${list.length} upstream model(s) from "${providerSlug}". Select models below to import & bind.`);
    } finally {
      setDiscoverLoading(false);
    }
  }

  async function importSelectedModels() {
    if (!discoverSlug || selectedImport.size === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const mult = Math.max(0.5, Number(importMarkup) || 1.25);
      const fixIn = Math.max(0, Number(importFixedIn) || 0);
      const fixOut = Math.max(0, Number(importFixedOut) || 0);

      const items = discovered
        .filter((m) => selectedImport.has(m.upstreamId))
        .map((m) => {
          let retailInputUsd = 0;
          let retailOutputUsd = 0;
          if (importPricingMode === 'free') {
            retailInputUsd = 0;
            retailOutputUsd = 0;
          } else if (importPricingMode === 'fixed') {
            retailInputUsd = fixIn;
            retailOutputUsd = fixOut;
          } else {
            retailInputUsd = m.isFree ? 0 : Number((m.wholesaleInputUsd * mult).toFixed(4));
            retailOutputUsd = m.isFree ? 0 : Number((m.wholesaleOutputUsd * mult).toFixed(4));
          }
          return {
            id: m.suggestedModelId,
            upstreamModel: m.upstreamId,
            name: m.name,
            org: m.org,
            contextLength: m.contextLength,
            wholesaleInputUsd: m.wholesaleInputUsd,
            wholesaleOutputUsd: m.wholesaleOutputUsd,
            retailInputUsd,
            retailOutputUsd,
            tags: retailInputUsd === 0 && retailOutputUsd === 0 ? ['free', 'agents'] : ['agents'],
            auto: false,
            priority: 0,
            description: m.description ?? null,
          };
        });

      const res = await adminFetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'batch_import', provider: discoverSlug, items }),
      });
      const data = (await res.json().catch(() => ({}))) as { imported?: number; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? 'Import failed.');
        return;
      }
      setNotice(
        `Imported & bound ${data.imported ?? items.length} model(s) from "${discoverSlug}" — live immediately in /models, /chat, Android app, and /v1/models!`,
      );
      setDiscoverSlug(null);
      setSelectedImport(new Set());
    } finally {
      setBusy(false);
    }
  }

  async function forceReloadGateway() {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch('/api/admin/providers/reload', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        reloaded?: boolean;
        syncedProviders?: number;
        totalDbKeys?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Reload failed.');
        return;
      }
      await refresh();
      setNotice(
        data.reloaded
          ? `Gateway reloaded live (${data.syncedProviders ?? 0} providers, ${data.totalDbKeys ?? 0} active keys).`
          : 'Gateway reload endpoint unreachable — web router still uses live Postgres immediately.',
      );
    } finally {
      setBusy(false);
    }
  }

  const totalActiveKeys = providers.reduce((n, p) => n + p.keys.filter((k) => k.enabled).length, 0);
  const filteredDiscovered = discovered.filter((m) => {
    const q = discoverFilter.trim().toLowerCase();
    if (!q) return true;
    return m.upstreamId.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || m.org.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Gateway live sync & summary bar */}
      <div className="card adm-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 99,
              background: gateway.reachable ? 'var(--vg-green)' : 'var(--vg-sand)',
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          <span style={{ fontWeight: 500, fontSize: 14 }}>
            Gateway: {gateway.reachable ? 'Connected & live' : 'Direct DB sync active'}
          </span>
          <span className="mn" style={{ fontSize: 12, color: 'var(--vg-ink3)' }}>
            {providers.length} pool(s) · {totalActiveKeys} active key(s)
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={formOpen ? 'btn gh' : 'btn key'}
            onClick={() => setFormOpen((v) => !v)}
            style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
          >
            <Icon name={formOpen ? 'x' : 'plus'} size={15} />
            {formOpen ? 'Hide form' : 'Add provider'}
          </button>
          <button
            type="button"
            className="btn gh"
            onClick={forceReloadGateway}
            disabled={busy}
            style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
          >
            <Icon name="refresh" size={14} />
            Reload gateway
          </button>
        </div>
      </div>

      {notice && (
        <div className="card" style={{ padding: '12px 15px', borderRadius: 14, borderColor: 'var(--vg-green-edge)', color: 'var(--vg-green)', fontSize: 13.5 }}>
          {notice}
        </div>
      )}
      {error && (
        <div className="card" style={{ padding: '12px 15px', borderRadius: 14, borderColor: 'var(--vg-red-edge)', color: 'var(--vg-red)', fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {/* Quick Presets Row */}
      <div className="scroll-x" style={{ display: 'flex', gap: 8, paddingBottom: 2 }}>
        {PRESETS.map((preset) => (
          <button key={preset.slug} type="button" className="chip" onClick={() => applyPreset(preset)}>
            + {preset.label}
          </button>
        ))}
      </div>

      {/* Collapsible Add / Edit Provider Form */}
      {formOpen && (
        <form onSubmit={saveProvider} className="card adm-form-card">
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>Add / Edit Upstream Provider</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--vg-ink3)' }}>
              Add any OpenAI, OpenRouter, Anthropic, Gemini, DeepSeek, Groq, Together, You.com, or custom relay. Keys are encrypted with AES-256-GCM and take effect with zero app updates.
            </p>
          </div>

          <div className="adm-form-grid">
            <label className="adm-field">
              <span>Slug (endpoint provider)</span>
              <input className="adm-input" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="openrouter | openai | google | deepseek" required />
            </label>
            <label className="adm-field">
              <span>Display name</span>
              <input className="adm-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="OpenRouter Multi-Model" required />
            </label>
            <label className="adm-field">
              <span>Protocol adapter</span>
              <select className="adm-input" value={kind} onChange={(e) => setKind(e.target.value as UpstreamProviderKind)}>
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Base URL</span>
              <input
                className="adm-input"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://openrouter.ai/api/v1"
                required
              />
            </label>
            <label className="adm-field">
              <span>Multi-key rotation strategy</span>
              <select className="adm-input" value={keyStrategy} onChange={(e) => setKeyStrategy(e.target.value as UpstreamKeyStrategy)}>
                {STRATEGIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Public masked label</span>
              <input className="adm-input" value={publicLabel} onChange={(e) => setPublicLabel(e.target.value)} placeholder="vigas-edge" />
            </label>
          </div>

          <label className="adm-field">
            <span>Allowed models (optional — comma-separated for strict scoping, empty = all mapped models)</span>
            <input
              className="adm-input"
              value={allowedModels}
              onChange={(e) => setAllowedModels(e.target.value)}
              placeholder="google/gemini-4-hydrogen, google/gemini-4-hydrogen:free"
            />
          </label>

          <div className="adm-form-foot">
            <div style={{ display: 'flex', gap: 16, fontSize: 13.5, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
                Mask upstream host
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                Enabled
              </label>
            </div>
            <button type="submit" className="btn key adm-full-xs" disabled={busy}>
              Save Provider
            </button>
          </div>
        </form>
      )}

      {/* Provider Pool Cards */}
      {providers.length === 0 ? (
        <div className="card" style={{ padding: 22, borderRadius: 20, color: 'var(--vg-ink2)', fontSize: 14, lineHeight: 1.6 }}>
          No DB providers configured yet. Tap any preset above (e.g. <strong>+ OpenRouter</strong>,{' '}
          <strong>+ Google Gemini (Free)</strong>, or <strong>+ OpenAI Official</strong>), save it, paste API key(s), test connection, and click{' '}
          <strong>Fetch models</strong> to import models in one click.
        </div>
      ) : (
        providers.map((p, idx) => {
          const live = gateway.pools[p.slug];
          const probe = probes[`provider:${p.slug}`];
          const isDiscoverOpen = discoverSlug === p.slug;
          return (
            <div key={p.slug} className={`card adm-pool-card${idx === 0 ? ' glow-signal' : ''}`} style={{ borderRadius: 24 }}>
              <div className="adm-pool-head">
                <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{p.name}</h3>
                    <span className="adm-pill subtle">{p.slug}</span>
                    <span className="adm-pill indigo">
                      {p.kind} · {p.keyStrategy}
                    </span>
                    <span className={`adm-pill ${p.enabled ? 'ok' : 'err'}`}>{p.enabled ? 'active' : 'disabled'}</span>
                    <span className="adm-pill ok">AES-256-GCM · {p.keys.filter((k) => k.enabled).length}/{p.keys.length} key(s)</span>
                    {probe && (
                      <span className={`adm-pill ${probe.ok ? 'ok' : 'err'}`}>
                        {probe.ok ? `OK · ${probe.latencyMs}ms · ${probe.modelsCount} models` : `ERR HTTP ${probe.status}`}
                      </span>
                    )}
                  </div>
                  <div className="mn" style={{ fontSize: 12, color: 'var(--vg-ink3)', marginTop: 5, overflowWrap: 'anywhere' }}>
                    {p.baseUrl}
                    {p.allowedModels ? ` · allowed: ${p.allowedModels.join(', ')}` : ' · all mapped models'}
                    {p.hidden ? ` · masked as ${p.publicLabel}` : ''}
                  </div>
                  {live && (
                    <div className="mn" style={{ fontSize: 12, color: 'var(--vg-ink2)', marginTop: 6 }}>
                      Live pool: <strong style={{ color: 'var(--vg-green)' }}>{live.healthy} healthy</strong> · {live.coolingDown} cooling ·{' '}
                      {live.exhausted} exhausted · {live.budgetCapped} capped ({live.total} total)
                    </div>
                  )}
                </div>
                <div className="adm-pool-actions">
                  <button
                    type="button"
                    className="btn gh"
                    onClick={() => testConnection({ providerSlug: p.slug })}
                    disabled={busy || testingTarget === `provider:${p.slug}` || p.keys.filter((k) => k.enabled).length === 0}
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
                  >
                    {testingTarget === `provider:${p.slug}` ? 'Testing…' : 'Test'}
                  </button>
                  <button
                    type="button"
                    className="btn gh"
                    onClick={() => (isDiscoverOpen ? setDiscoverSlug(null) : openDiscoverModels(p.slug))}
                    disabled={busy || p.keys.filter((k) => k.enabled).length === 0}
                    style={{
                      minHeight: 36,
                      padding: '0 12px',
                      fontSize: 13,
                      ...(isDiscoverOpen ? { borderColor: 'var(--vg-orange-edge)', color: 'var(--vg-orange-text)' } : {}),
                    }}
                  >
                    {isDiscoverOpen ? 'Close import' : 'Fetch models'}
                  </button>
                  <button
                    type="button"
                    className="btn gh"
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const res = await adminFetch('/api/admin/providers', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            slug: p.slug,
                            name: p.name,
                            kind: p.kind,
                            baseUrl: p.baseUrl,
                            keyStrategy: p.keyStrategy,
                            allowedModels: p.allowedModels,
                            hidden: p.hidden,
                            publicLabel: p.publicLabel,
                            enabled: !p.enabled,
                          }),
                        });
                        if (!res.ok) {
                          const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
                          setError(d.error?.message ?? 'Could not toggle provider.');
                          return;
                        }
                        await refresh();
                        setNotice(`Provider "${p.slug}" ${p.enabled ? 'disabled' : 'enabled'}.`);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    disabled={busy}
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
                  >
                    {p.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" className="btn gh" onClick={() => editProvider(p)} style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn gh"
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 13, color: 'var(--vg-red)' }}
                    onClick={() => deleteProvider(p.slug)}
                    disabled={busy}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {/* 1-Click Model Discovery & Bulk Import Drawer */}
              {isDiscoverOpen && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    border: '1px solid var(--vg-orange-edge)',
                    background: 'var(--vg-bg2)',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        Discover &amp; Import Models from <span className="mn">{p.slug}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--vg-ink3)' }}>
                        Selected models are added to Vigas catalog + bound to this provider immediately (zero app updates).
                      </div>
                    </div>
                    <input
                      className="adm-input"
                      style={{ maxWidth: 240 }}
                      placeholder="Filter discovered models…"
                      value={discoverFilter}
                      onChange={(e) => setDiscoverFilter(e.target.value)}
                    />
                  </div>

                  {/* Pricing mode selector for bulk import */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
                    <span style={{ color: 'var(--vg-ink2)' }}>Retail pricing:</span>
                    <button
                      type="button"
                      className={`chip${importPricingMode === 'markup' ? ' on' : ''}`}
                      onClick={() => setImportPricingMode('markup')}
                    >
                      Wholesale × Markup
                    </button>
                    <button
                      type="button"
                      className={`chip${importPricingMode === 'free' ? ' on' : ''}`}
                      onClick={() => setImportPricingMode('free')}
                    >
                      Make FREE ($0)
                    </button>
                    <button
                      type="button"
                      className={`chip${importPricingMode === 'fixed' ? ' on' : ''}`}
                      onClick={() => setImportPricingMode('fixed')}
                    >
                      Fixed $/1M
                    </button>
                    {importPricingMode === 'markup' && (
                      <input
                        className="adm-input mn"
                        type="number"
                        step="0.05"
                        min="1"
                        style={{ width: 88 }}
                        value={importMarkup}
                        onChange={(e) => setImportMarkup(e.target.value)}
                        title="Retail multiplier (e.g. 1.25 = +25%)"
                      />
                    )}
                    {importPricingMode === 'fixed' && (
                      <>
                        <input
                          className="adm-input mn"
                          type="number"
                          step="0.01"
                          min="0"
                          style={{ width: 92 }}
                          placeholder="In $/1M"
                          value={importFixedIn}
                          onChange={(e) => setImportFixedIn(e.target.value)}
                        />
                        <input
                          className="adm-input mn"
                          type="number"
                          step="0.01"
                          min="0"
                          style={{ width: 92 }}
                          placeholder="Out $/1M"
                          value={importFixedOut}
                          onChange={(e) => setImportFixedOut(e.target.value)}
                        />
                      </>
                    )}
                  </div>

                  {discoverLoading ? (
                    <div className="mn" style={{ fontSize: 13, color: 'var(--vg-ink3)', padding: '12px 0' }}>
                      Querying {p.baseUrl}/models…
                    </div>
                  ) : filteredDiscovered.length === 0 ? (
                    <div className="mn" style={{ fontSize: 13, color: 'var(--vg-ink3)', padding: '8px 0' }}>
                      No models matched.
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          maxHeight: 260,
                          overflowY: 'auto',
                          display: 'grid',
                          gap: 6,
                          paddingRight: 4,
                        }}
                      >
                        {filteredDiscovered.slice(0, 80).map((m) => {
                          const checked = selectedImport.has(m.upstreamId);
                          return (
                            <label
                              key={m.upstreamId}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 10,
                                padding: '8px 10px',
                                borderRadius: 10,
                                border: `1px solid ${checked ? 'var(--vg-orange-edge)' : 'var(--vg-line)'}`,
                                background: checked ? 'var(--vg-surface)' : 'transparent',
                                cursor: 'pointer',
                                fontSize: 12.5,
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setSelectedImport((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(m.upstreamId)) next.delete(m.upstreamId);
                                      else next.add(m.upstreamId);
                                      return next;
                                    });
                                  }}
                                />
                                <span style={{ minWidth: 0 }}>
                                  <strong style={{ display: 'block' }}>{m.name}</strong>
                                  <span className="mn" style={{ fontSize: 11.5, color: 'var(--vg-ink3)' }}>
                                    {m.suggestedModelId} ← {m.upstreamId} · {Math.round(m.contextLength / 1000)}K
                                  </span>
                                </span>
                              </span>
                              <span className="mn" style={{ whiteSpace: 'nowrap', color: m.isFree ? 'var(--vg-green)' : 'var(--vg-ink2)' }}>
                                {m.isFree ? 'FREE' : `$${m.wholesaleInputUsd} / $${m.wholesaleOutputUsd}`}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span className="mn" style={{ fontSize: 12, color: 'var(--vg-ink3)' }}>
                          Showing {Math.min(filteredDiscovered.length, 80)} of {filteredDiscovered.length} · {selectedImport.size} selected
                        </span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn gh"
                            style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5 }}
                            onClick={() => setSelectedImport(new Set(filteredDiscovered.slice(0, 20).map((m) => m.upstreamId)))}
                          >
                            Select top 20
                          </button>
                          <button
                            type="button"
                            className="btn key"
                            style={{ minHeight: 36, padding: '0 14px', fontSize: 13 }}
                            disabled={busy || selectedImport.size === 0}
                            onClick={importSelectedModels}
                          >
                            Import &amp; Bind {selectedImport.size} Model(s)
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Bulk Paste Multi-Keys */}
              <div className="adm-bulk-box">
                <div style={{ fontSize: 13, fontWeight: 500 }}>Bulk add API keys (newline, comma, or `/`)</div>
                <textarea
                  rows={3}
                  className="adm-input mn"
                  style={{ fontSize: 12.5, lineHeight: 1.5 }}
                  placeholder="sk-or-v1-... / sk-ant-... / AIzaSy...  (or one key per line)"
                  value={bulkText[p.slug] ?? ''}
                  onChange={(e) => setBulkText((prev) => ({ ...prev, [p.slug]: e.target.value }))}
                />
                <div className="adm-bulk-row">
                  <input
                    className="adm-input"
                    placeholder="Label prefix (opt.)"
                    value={bulkPrefix[p.slug] ?? ''}
                    onChange={(e) => setBulkPrefix((prev) => ({ ...prev, [p.slug]: e.target.value }))}
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="adm-input"
                    placeholder="Budget USD (e.g. 100)"
                    value={bulkBudget[p.slug] ?? ''}
                    onChange={(e) => setBulkBudget((prev) => ({ ...prev, [p.slug]: e.target.value }))}
                  />
                  <button type="button" className="btn key adm-full-xs" onClick={() => addBulkKeys(p.slug)} disabled={busy} style={{ minHeight: 40 }}>
                    + Add &amp; Activate Keys
                  </button>
                </div>
              </div>

              {/* Stored Keys: Desktop Table */}
              {p.keys.length > 0 && (
                <>
                  <div className="adm-desktop" style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr className="mn" style={{ textAlign: 'left', color: 'var(--vg-ink3)', borderBottom: '1px solid var(--vg-line)' }}>
                          <th style={{ padding: '8px 10px' }}>Label</th>
                          <th style={{ padding: '8px 10px' }}>Masked Key</th>
                          <th style={{ padding: '8px 10px' }}>Budget Cap</th>
                          <th style={{ padding: '8px 10px' }}>Status</th>
                          <th style={{ padding: '8px 10px', textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.keys.map((k) => {
                          const liveKey = live?.keys.find((lk) => lk.label === k.label);
                          const keyProbe = probes[k.id];
                          const statusTone = !k.enabled
                            ? 'subtle'
                            : liveKey?.status === 'exhausted' || liveKey?.status === 'budget_capped'
                              ? 'err'
                              : liveKey?.status === 'cooling_down'
                                ? 'warn'
                                : 'ok';
                          return (
                            <tr key={k.id} style={{ borderTop: '1px solid var(--vg-line)' }}>
                              <td className="mn" style={{ padding: '9px 10px', fontWeight: 500 }}>
                                {k.label}
                              </td>
                              <td className="mn" style={{ padding: '9px 10px', color: 'var(--vg-ink2)' }}>
                                {k.keyHint}
                              </td>
                              <td className="mn" style={{ padding: '9px 10px', color: 'var(--vg-ink2)' }}>
                                {k.budgetUsd !== null ? `$${k.budgetUsd.toFixed(2)}` : 'Unlimited'}
                                {liveKey ? ` (uses: ${liveKey.uses}, $${liveKey.spentUsd})` : ''}
                              </td>
                              <td className="mn" style={{ padding: '9px 10px' }}>
                                <span className={`adm-pill ${statusTone}`}>
                                  {!k.enabled ? 'disabled' : liveKey ? liveKey.status : 'active'}
                                  {liveKey?.cooldownRemainingSec ? ` (${liveKey.cooldownRemainingSec}s)` : ''}
                                </span>
                                {keyProbe && (
                                  <span className={`adm-pill ${keyProbe.ok ? 'ok' : 'err'}`} style={{ marginLeft: 6 }}>
                                    {keyProbe.ok ? `${keyProbe.latencyMs}ms` : `HTTP ${keyProbe.status}`}
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: '9px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <button
                                  type="button"
                                  className="chip"
                                  style={{ marginRight: 6 }}
                                  onClick={() => testConnection({ keyId: k.id })}
                                  disabled={busy || testingTarget === k.id}
                                >
                                  {testingTarget === k.id ? '…' : 'Test'}
                                </button>
                                <button
                                  type="button"
                                  className="chip"
                                  style={{ marginRight: 6 }}
                                  onClick={() => toggleKey(k.id, !k.enabled)}
                                  disabled={busy}
                                >
                                  {k.enabled ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  className="chip"
                                  style={{ color: 'var(--vg-red)' }}
                                  onClick={() => removeKey(k.id)}
                                  disabled={busy}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Stored Keys: Mobile Stacked Cards */}
                  <div className="adm-mobile-list">
                    {p.keys.map((k) => {
                      const liveKey = live?.keys.find((lk) => lk.label === k.label);
                      const statusTone = !k.enabled
                        ? 'subtle'
                        : liveKey?.status === 'exhausted' || liveKey?.status === 'budget_capped'
                          ? 'err'
                          : liveKey?.status === 'cooling_down'
                            ? 'warn'
                            : 'ok';
                      return (
                        <div key={k.id} className="adm-key-card">
                          <div className="adm-mcard-row">
                            <span className="mn" style={{ fontWeight: 600, fontSize: 13 }}>
                              {k.label}
                            </span>
                            <span className={`adm-pill ${statusTone}`}>
                              {!k.enabled ? 'disabled' : liveKey ? liveKey.status : 'active'}
                              {liveKey?.cooldownRemainingSec ? ` (${liveKey.cooldownRemainingSec}s)` : ''}
                            </span>
                          </div>
                          <div className="adm-mcard-row mn" style={{ fontSize: 12, color: 'var(--vg-ink2)' }}>
                            <span>{k.keyHint}</span>
                            <span>
                              {k.budgetUsd !== null ? `$${k.budgetUsd.toFixed(2)}` : 'Unlimited'}
                              {liveKey ? ` · ${liveKey.uses} req` : ''}
                            </span>
                          </div>
                          <div className="adm-mcard-actions">
                            <button
                              type="button"
                              className="btn gh"
                              style={{ flex: 1, minHeight: 36, fontSize: 12.5 }}
                              onClick={() => testConnection({ keyId: k.id })}
                              disabled={busy || testingTarget === k.id}
                            >
                              {testingTarget === k.id ? 'Testing…' : 'Test'}
                            </button>
                            <button
                              type="button"
                              className="btn gh"
                              style={{ flex: 1, minHeight: 36, fontSize: 12.5 }}
                              onClick={() => toggleKey(k.id, !k.enabled)}
                              disabled={busy}
                            >
                              {k.enabled ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              className="btn gh"
                              style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5, color: 'var(--vg-red)' }}
                              onClick={() => removeKey(k.id)}
                              disabled={busy}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
