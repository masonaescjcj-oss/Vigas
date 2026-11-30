'use client';

import { useState } from 'react';
import type { AdminModelRow } from '@vigas/db';
import { adminFetch } from '@/lib/client/admin-fetch';
import { Icon } from '../ui';

const ALL_TAGS = ['free', 'coding', 'reasoning', 'vision', 'agents'] as const;

export interface AdminProviderSummary {
  slug: string;
  name: string;
  kind: string;
  enabled: boolean;
  activeKeys: number;
}

type FilterTab = 'all' | 'free' | 'paid' | 'auto' | 'disabled' | 'unrouted';

export function ModelsManager({
  initialModels,
  initialProviders = [],
}: {
  initialModels: AdminModelRow[];
  initialProviders?: AdminProviderSummary[];
}) {
  const [models, setModels] = useState(initialModels);
  const [providers, setProviders] = useState<AdminProviderSummary[]>(initialProviders);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openDrawer, setOpenDrawer] = useState<'none' | 'model' | 'endpoint' | 'both'>(
    initialModels.length === 0 ? 'both' : 'none',
  );

  // Inline quick price editor state
  const [quickPriceId, setQuickPriceId] = useState<string | null>(null);
  const [quickIn, setQuickIn] = useState('');
  const [quickOut, setQuickOut] = useState('');

  // Model form
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [contextLength, setContextLength] = useState('128000');
  const [inputUsd, setInputUsd] = useState('0.5');
  const [outputUsd, setOutputUsd] = useState('1.5');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>(['agents']);
  const [auto, setAuto] = useState(false);
  const [modelEnabled, setModelEnabled] = useState(true);

  // Endpoint binding form
  const [epModelId, setEpModelId] = useState('');
  const [epProvider, setEpProvider] = useState(initialProviders[0]?.slug ?? 'google');
  const [epCustomProvider, setEpCustomProvider] = useState('');
  const [epUpstream, setEpUpstream] = useState('');
  const [epInUsd, setEpInUsd] = useState('0');
  const [epOutUsd, setEpOutUsd] = useState('0');
  const [epPriority, setEpPriority] = useState('0');
  const [epEnabled, setEpEnabled] = useState(true);

  const providerMap = new Map(providers.map((p) => [p.slug, p]));

  function activeKeyCountForModel(m: AdminModelRow): number {
    return m.endpoints
      .filter((ep) => ep.enabled)
      .reduce((sum, ep) => {
        const p = providerMap.get(ep.provider);
        return sum + (p && p.enabled ? p.activeKeys : 0);
      }, 0);
  }

  async function refresh() {
    const res = await adminFetch('/api/admin/models');
    if (!res.ok) return;
    const data = (await res.json()) as { models: AdminModelRow[]; providers?: AdminProviderSummary[] };
    setModels(data.models);
    if (data.providers) setProviders(data.providers);
  }

  async function saveModelPayload(payload: {
    id: string;
    name: string;
    org: string;
    contextLength: number;
    inputUsd: number;
    outputUsd: number;
    tags: string[];
    auto: boolean;
    enabled: boolean;
    description: string | null;
  }, successMsg: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'model', ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? 'Failed to save model.');
        return false;
      }
      await refresh();
      setNotice(successMsg);
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function saveModel(e: React.FormEvent) {
    e.preventDefault();
    const ok = await saveModelPayload(
      {
        id,
        name,
        org,
        contextLength: Number(contextLength),
        inputUsd: Number(inputUsd),
        outputUsd: Number(outputUsd),
        tags,
        auto,
        enabled: modelEnabled,
        description: description.trim() || null,
      },
      `Model "${id}" saved — live across /models, /chat, Android app, and /v1/models.`,
    );
    if (ok) setEpModelId(id.trim().toLowerCase());
  }

  async function toggleModelEnabled(m: AdminModelRow) {
    await saveModelPayload(
      {
        id: m.id,
        name: m.name,
        org: m.org,
        contextLength: m.contextLength,
        inputUsd: m.inputUsd,
        outputUsd: m.outputUsd,
        tags: m.tags,
        auto: m.auto,
        enabled: !m.enabled,
        description: m.description,
      },
      `Model "${m.id}" ${m.enabled ? 'hidden from users & apps' : 'enabled live'}.`,
    );
  }

  async function toggleModelFree(m: AdminModelRow) {
    const currentlyFree = m.inputUsd === 0 && m.outputUsd === 0;
    const primaryEp = m.endpoints.find((e) => e.enabled) ?? m.endpoints[0];
    const nextIn = currentlyFree ? (primaryEp && primaryEp.inputUsd > 0 ? Number((primaryEp.inputUsd * 1.25).toFixed(4)) : 0.5) : 0;
    const nextOut = currentlyFree ? (primaryEp && primaryEp.outputUsd > 0 ? Number((primaryEp.outputUsd * 1.25).toFixed(4)) : 1.5) : 0;
    await saveModelPayload(
      {
        id: m.id,
        name: m.name,
        org: m.org,
        contextLength: m.contextLength,
        inputUsd: nextIn,
        outputUsd: nextOut,
        tags: m.tags,
        auto: m.auto,
        enabled: m.enabled,
        description: m.description,
      },
      currentlyFree
        ? `"${m.id}" switched to PAID ($${nextIn} / $${nextOut} per 1M).`
        : `"${m.id}" switched to FREE ($0 / $0).`,
    );
  }

  async function saveQuickPrice(m: AdminModelRow) {
    const ok = await saveModelPayload(
      {
        id: m.id,
        name: m.name,
        org: m.org,
        contextLength: m.contextLength,
        inputUsd: Math.max(0, Number(quickIn) || 0),
        outputUsd: Math.max(0, Number(quickOut) || 0),
        tags: m.tags,
        auto: m.auto,
        enabled: m.enabled,
        description: m.description,
      },
      `Updated price for "${m.id}" to $${quickIn} / $${quickOut} per 1M.`,
    );
    if (ok) setQuickPriceId(null);
  }

  async function saveEndpoint(e: React.FormEvent) {
    e.preventDefault();
    const resolvedProvider = epProvider === '__custom__' ? epCustomProvider.trim().toLowerCase() : epProvider;
    if (!resolvedProvider) {
      setError('Choose or enter a provider slug.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'endpoint',
          modelId: epModelId,
          provider: resolvedProvider,
          upstreamModel: epUpstream,
          inputUsd: Number(epInUsd),
          outputUsd: Number(epOutUsd),
          priority: Number(epPriority),
          enabled: epEnabled,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? 'Failed to save endpoint.');
        return;
      }
      await refresh();
      setNotice(`Endpoint ${resolvedProvider} → ${epUpstream} mapped to "${epModelId}".`);
    } finally {
      setBusy(false);
    }
  }

  async function deleteEndpoint(provider: string, modelId: string) {
    if (!confirm(`Remove endpoint ${provider} from ${modelId}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(
        `/api/admin/models?provider=${encodeURIComponent(provider)}&modelId=${encodeURIComponent(modelId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Failed to delete endpoint.');
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteModel(modelId: string) {
    if (!confirm(`Delete model "${modelId}" and all of its endpoint bindings?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`/api/admin/models?modelId=${encodeURIComponent(modelId)}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Failed to delete model.');
        return;
      }
      await refresh();
      setNotice(`Deleted model "${modelId}".`);
    } finally {
      setBusy(false);
    }
  }

  async function toggleEndpoint(ep: AdminModelRow['endpoints'][number]) {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'endpoint',
          modelId: ep.modelId,
          provider: ep.provider,
          upstreamModel: ep.upstreamModel,
          inputUsd: ep.inputUsd,
          outputUsd: ep.outputUsd,
          priority: ep.priority,
          enabled: !ep.enabled,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? 'Failed to toggle endpoint.');
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function startEditModel(m: AdminModelRow) {
    setId(m.id);
    setName(m.name);
    setOrg(m.org);
    setContextLength(String(m.contextLength));
    setInputUsd(String(m.inputUsd));
    setOutputUsd(String(m.outputUsd));
    setDescription(m.description ?? '');
    setTags(m.tags);
    setAuto(m.auto);
    setModelEnabled(m.enabled);
    setEpModelId(m.id);
    setOpenDrawer('model');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startBindModel(m: AdminModelRow) {
    setEpModelId(m.id);
    setEpUpstream(m.id.includes('/') ? m.id.split('/').slice(1).join('/') : m.id);
    setOpenDrawer('endpoint');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function applyRetailPreset(mult: number | 'free') {
    if (mult === 'free') {
      setInputUsd('0');
      setOutputUsd('0');
      if (!tags.includes('free')) setTags([...tags, 'free']);
      return;
    }
    const existing = models.find((m) => m.id === id.trim().toLowerCase());
    const baseIn = existing?.endpoints[0]?.inputUsd || Number(inputUsd) || 0.5;
    const baseOut = existing?.endpoints[0]?.outputUsd || Number(outputUsd) || 1.5;
    setInputUsd(String(Number((baseIn * mult).toFixed(4))));
    setOutputUsd(String(Number((baseOut * mult).toFixed(4))));
    setTags(tags.filter((t) => t !== 'free'));
  }

  const freeCount = models.filter((m) => m.inputUsd === 0 && m.outputUsd === 0).length;
  const paidCount = models.length - freeCount;
  const disabledCount = models.filter((m) => !m.enabled).length;
  const unroutedCount = models.filter((m) => m.endpoints.filter((e) => e.enabled).length === 0).length;

  const filtered = models.filter((m) => {
    const isFree = m.inputUsd === 0 && m.outputUsd === 0;
    if (filterTab === 'free' && !isFree) return false;
    if (filterTab === 'paid' && isFree) return false;
    if (filterTab === 'auto' && !m.auto) return false;
    if (filterTab === 'disabled' && m.enabled) return false;
    if (filterTab === 'unrouted' && m.endpoints.filter((e) => e.enabled).length > 0) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.id.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.org.toLowerCase().includes(q) ||
      (m.description ?? '').toLowerCase().includes(q) ||
      m.endpoints.some((ep) => ep.provider.includes(q) || ep.upstreamModel.toLowerCase().includes(q))
    );
  });

  const showModelForm = openDrawer === 'model' || openDrawer === 'both';
  const showEndpointForm = openDrawer === 'endpoint' || openDrawer === 'both';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Quick drawer action bar */}
      <div className="card adm-toolbar">
        <div className="mn" style={{ fontSize: 12.5, color: 'var(--vg-ink2)' }}>
          {models.length} model(s) · {freeCount} free · {paidCount} paid ·{' '}
          {models.reduce((n, m) => n + m.endpoints.filter((e) => e.enabled).length, 0)} active route(s)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={showModelForm ? 'btn gh' : 'btn key'}
            onClick={() => setOpenDrawer(showModelForm ? 'none' : 'model')}
            style={{ minHeight: 38, padding: '0 13px', fontSize: 13 }}
          >
            <Icon name={showModelForm ? 'x' : 'plus'} size={15} />
            {showModelForm ? 'Close model form' : 'Add model'}
          </button>
          <button
            type="button"
            className="btn gh"
            onClick={() => setOpenDrawer(showEndpointForm ? 'none' : 'endpoint')}
            style={{
              minHeight: 38,
              padding: '0 13px',
              fontSize: 13,
              ...(showEndpointForm ? { borderColor: 'var(--vg-orange-edge)', color: 'var(--vg-orange-text)' } : {}),
            }}
          >
            <Icon name="sliders" size={14} />
            {showEndpointForm ? 'Close binding' : 'Bind endpoint'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="card" style={{ padding: '11px 15px', borderRadius: 14, borderColor: 'var(--vg-green-edge)', color: 'var(--vg-green)', fontSize: 13.5 }}>
          {notice}
        </div>
      )}
      {error && (
        <div className="card" style={{ padding: '11px 15px', borderRadius: 14, borderColor: 'var(--vg-red-edge)', color: 'var(--vg-red)', fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {(showModelForm || showEndpointForm) && (
        <div className="adm-dual-forms">
          {showModelForm && (
            <form onSubmit={saveModel} className="card adm-form-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 17 }}>Add / Edit Public Model</h2>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  <button type="button" className="chip" onClick={() => applyRetailPreset('free')}>
                    Free $0
                  </button>
                  <button type="button" className="chip" onClick={() => applyRetailPreset(1.25)}>
                    +25%
                  </button>
                  <button type="button" className="chip" onClick={() => applyRetailPreset(1.5)}>
                    +50%
                  </button>
                  <button type="button" className="chip" onClick={() => applyRetailPreset(2)}>
                    2×
                  </button>
                </div>
              </div>
              <div className="adm-form-2col">
                <input className="adm-input" placeholder="Model ID (e.g. deepseek/v4.1-flash)" value={id} onChange={(e) => setId(e.target.value)} required />
                <input className="adm-input" placeholder="Display Name" value={name} onChange={(e) => setName(e.target.value)} required />
                <input className="adm-input" placeholder="Org (Google, OpenAI, Anthropic…)" value={org} onChange={(e) => setOrg(e.target.value)} required />
                <input className="adm-input" type="number" placeholder="Context length" value={contextLength} onChange={(e) => setContextLength(e.target.value)} />
                <input className="adm-input" type="number" step="0.0001" min="0" placeholder="Retail In $/1M (0 = Free)" value={inputUsd} onChange={(e) => setInputUsd(e.target.value)} />
                <input className="adm-input" type="number" step="0.0001" min="0" placeholder="Retail Out $/1M (0 = Free)" value={outputUsd} onChange={(e) => setOutputUsd(e.target.value)} />
              </div>
              <input
                className="adm-input"
                placeholder="Short model description (shown in /chat, /models & Android)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {ALL_TAGS.map((t) => {
                  const on = tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`chip${on ? ' on' : ''}`}
                      onClick={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])}
                    >
                      {t}
                    </button>
                  );
                })}
                <label style={{ marginLeft: 'auto', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
                  vigas/auto
                </label>
                <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={modelEnabled} onChange={(e) => setModelEnabled(e.target.checked)} />
                  Visible
                </label>
              </div>
              <button type="submit" className="btn key adm-full-xs" disabled={busy}>
                Save Model
              </button>
            </form>
          )}

          {showEndpointForm && (
            <form onSubmit={saveEndpoint} className="card adm-form-card">
              <h2 style={{ margin: 0, fontSize: 17 }}>Bind Provider Endpoint</h2>
              <div className="adm-form-2col">
                <input className="adm-input" placeholder="Vigas Model ID" value={epModelId} onChange={(e) => setEpModelId(e.target.value)} required />
                <select
                  className="adm-input"
                  value={epProvider}
                  onChange={(e) => setEpProvider(e.target.value)}
                >
                  {providers.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.slug} ({p.kind} · {p.activeKeys} key{p.activeKeys === 1 ? '' : 's'})
                    </option>
                  ))}
                  {!providers.some((p) => p.slug === 'google') && <option value="google">google (env)</option>}
                  {!providers.some((p) => p.slug === 'sevenapi') && <option value="sevenapi">sevenapi (env)</option>}
                  {!providers.some((p) => p.slug === 'openrouter') && <option value="openrouter">openrouter</option>}
                  <option value="__custom__">+ Custom provider slug…</option>
                </select>
                {epProvider === '__custom__' && (
                  <input
                    className="adm-input"
                    placeholder="Custom provider slug (e.g. groq)"
                    value={epCustomProvider}
                    onChange={(e) => setEpCustomProvider(e.target.value)}
                    required
                  />
                )}
                <input className="adm-input" placeholder="Upstream model slug" value={epUpstream} onChange={(e) => setEpUpstream(e.target.value)} required />
                <input className="adm-input" type="number" placeholder="Priority (0 = first)" value={epPriority} onChange={(e) => setEpPriority(e.target.value)} />
                <input className="adm-input" type="number" step="0.0001" min="0" placeholder="Wholesale In $/1M" value={epInUsd} onChange={(e) => setEpInUsd(e.target.value)} />
                <input className="adm-input" type="number" step="0.0001" min="0" placeholder="Wholesale Out $/1M" value={epOutUsd} onChange={(e) => setEpOutUsd(e.target.value)} />
              </div>
              <div className="adm-form-foot">
                <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={epEnabled} onChange={(e) => setEpEnabled(e.target.checked)} />
                  Endpoint enabled
                </label>
                <button type="submit" className="btn key adm-full-xs" disabled={busy}>
                  Save Endpoint
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Catalog Filter Tabs + Search + List */}
      <div className="card" style={{ padding: 16, borderRadius: 20, display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                ['all', `All (${models.length})`],
                ['free', `Free (${freeCount})`],
                ['paid', `Paid (${paidCount})`],
                ['auto', 'Auto'],
                ['disabled', `Hidden (${disabledCount})`],
                ['unrouted', `Unrouted (${unroutedCount})`],
              ] as Array<[FilterTab, string]>
            ).map(([k, lbl]) => (
              <button key={k} type="button" className={`chip${filterTab === k ? ' on' : ''}`} onClick={() => setFilterTab(k)}>
                {lbl}
              </button>
            ))}
          </div>
          <input
            className="adm-input"
            style={{ maxWidth: 280 }}
            placeholder="Filter by model, org, or provider…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {filtered.length === 0 ? (
          <p style={{ margin: '6px 0', color: 'var(--vg-ink3)', fontSize: 14 }}>
            No models match this filter.
          </p>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="adm-desktop" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 820 }}>
                <thead>
                  <tr className="mn" style={{ textAlign: 'left', color: 'var(--vg-ink3)', borderBottom: '1px solid var(--vg-line)' }}>
                    <th style={{ padding: '8px 10px' }}>Model</th>
                    <th style={{ padding: '8px 10px' }}>Retail ($/1M)</th>
                    <th style={{ padding: '8px 10px' }}>Upstream Endpoints</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => {
                    const isFree = m.inputUsd === 0 && m.outputUsd === 0;
                    const activeKeys = activeKeyCountForModel(m);
                    const editingQuick = quickPriceId === m.id;
                    return (
                      <tr key={m.id} style={{ borderTop: '1px solid var(--vg-line)', opacity: m.enabled ? 1 : 0.58 }}>
                        <td style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 500 }}>{m.name}</span>
                            {!m.enabled && <span className="adm-pill err">hidden</span>}
                            {m.auto && <span className="adm-pill indigo">auto</span>}
                            {activeKeys > 0 ? (
                              <span className="adm-pill ok">{activeKeys} key{activeKeys === 1 ? '' : 's'}</span>
                            ) : m.endpoints.some((e) => e.enabled) ? (
                              <span className="adm-pill subtle">env/gateway</span>
                            ) : (
                              <span className="adm-pill warn">no route</span>
                            )}
                          </div>
                          <div className="mn" style={{ fontSize: 12, color: 'var(--vg-ink3)', marginTop: 2 }}>
                            {m.id} · {(m.contextLength / 1000).toFixed(0)}K
                          </div>
                        </td>
                        <td className="mn" style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                          {editingQuick ? (
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              <input
                                className="adm-input mn"
                                type="number"
                                step="0.001"
                                min="0"
                                style={{ width: 68, padding: '4px 6px', fontSize: 12 }}
                                value={quickIn}
                                onChange={(e) => setQuickIn(e.target.value)}
                              />
                              <span>/</span>
                              <input
                                className="adm-input mn"
                                type="number"
                                step="0.001"
                                min="0"
                                style={{ width: 68, padding: '4px 6px', fontSize: 12 }}
                                value={quickOut}
                                onChange={(e) => setQuickOut(e.target.value)}
                              />
                              <button type="button" className="chip on" onClick={() => saveQuickPrice(m)} disabled={busy}>
                                ✓
                              </button>
                              <button type="button" className="chip" onClick={() => setQuickPriceId(null)}>
                                ×
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPriceId(m.id);
                                setQuickIn(String(m.inputUsd));
                                setQuickOut(String(m.outputUsd));
                              }}
                              title="Click to quick-edit retail price"
                              style={{
                                border: 0,
                                background: 'transparent',
                                padding: 0,
                                cursor: 'pointer',
                                font: 'inherit',
                                color: isFree ? 'var(--vg-green)' : 'var(--vg-ink)',
                                fontWeight: isFree ? 600 : 400,
                              }}
                            >
                              {isFree ? 'FREE ($0)' : `$${m.inputUsd} / $${m.outputUsd}`}
                            </button>
                          )}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {m.endpoints.map((ep) => (
                              <span
                                key={`${ep.provider}:${ep.modelId}`}
                                className="mn adm-ep-pill"
                                style={{ opacity: ep.enabled ? 1 : 0.55 }}
                              >
                                <strong style={{ color: ep.enabled ? 'var(--vg-green)' : 'var(--vg-red)' }}>{ep.provider}</strong>
                                <span>→ {ep.upstreamModel}</span>
                                <span style={{ color: 'var(--vg-ink3)' }}>
                                  (p{ep.priority} · ${ep.inputUsd}/${ep.outputUsd})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleEndpoint(ep)}
                                  style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--vg-indigo)', padding: 0, fontSize: 11 }}
                                >
                                  {ep.enabled ? 'off' : 'on'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteEndpoint(ep.provider, ep.modelId)}
                                  style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--vg-red)', padding: 0, fontSize: 11 }}
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button type="button" className="chip" style={{ marginRight: 5 }} onClick={() => toggleModelFree(m)} disabled={busy}>
                            {isFree ? 'Make Paid' : 'Make Free'}
                          </button>
                          <button type="button" className="chip" style={{ marginRight: 5 }} onClick={() => toggleModelEnabled(m)} disabled={busy}>
                            {m.enabled ? 'Hide' : 'Show'}
                          </button>
                          <button type="button" className="chip" style={{ marginRight: 5 }} onClick={() => startBindModel(m)}>
                            + Bind
                          </button>
                          <button type="button" className="chip" style={{ marginRight: 5 }} onClick={() => startEditModel(m)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="chip"
                            style={{ color: 'var(--vg-red)' }}
                            onClick={() => deleteModel(m.id)}
                            disabled={busy}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Model Cards */}
            <div className="adm-mobile-list">
              {filtered.map((m) => {
                const isFree = m.inputUsd === 0 && m.outputUsd === 0;
                return (
                  <div key={m.id} className="adm-key-card" style={{ opacity: m.enabled ? 1 : 0.6 }}>
                    <div className="adm-mcard-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14.5 }}>
                          {m.name} {!m.enabled && <span className="adm-pill err">hidden</span>}
                        </div>
                        <div className="mn" style={{ fontSize: 11.5, color: 'var(--vg-ink3)', overflowWrap: 'anywhere' }}>
                          {m.id} · {(m.contextLength / 1000).toFixed(0)}K
                        </div>
                      </div>
                      <span className={`adm-pill ${isFree ? 'ok' : 'subtle'}`}>
                        {isFree ? 'FREE' : `$${m.inputUsd}/$${m.outputUsd}`}
                      </span>
                    </div>

                    {m.endpoints.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {m.endpoints.map((ep) => (
                          <span
                            key={`${ep.provider}:${ep.modelId}`}
                            className="mn adm-ep-pill"
                            style={{ opacity: ep.enabled ? 1 : 0.55 }}
                          >
                            <strong style={{ color: ep.enabled ? 'var(--vg-green)' : 'var(--vg-red)' }}>{ep.provider}</strong>
                            <span>→ {ep.upstreamModel}</span>
                            <button
                              type="button"
                              onClick={() => toggleEndpoint(ep)}
                              style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--vg-indigo)', padding: '0 2px', fontSize: 11.5 }}
                            >
                              {ep.enabled ? 'off' : 'on'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteEndpoint(ep.provider, ep.modelId)}
                              style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--vg-red)', padding: '0 2px', fontSize: 12 }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="adm-mcard-actions" style={{ flexWrap: 'wrap' }}>
                      <button type="button" className="btn gh" style={{ flex: 1, minHeight: 34, fontSize: 12 }} onClick={() => toggleModelFree(m)} disabled={busy}>
                        {isFree ? 'Paid' : 'Free'}
                      </button>
                      <button type="button" className="btn gh" style={{ flex: 1, minHeight: 34, fontSize: 12 }} onClick={() => toggleModelEnabled(m)} disabled={busy}>
                        {m.enabled ? 'Hide' : 'Show'}
                      </button>
                      <button type="button" className="btn gh" style={{ flex: 1, minHeight: 34, fontSize: 12 }} onClick={() => startBindModel(m)}>
                        + Bind
                      </button>
                      <button type="button" className="btn gh" style={{ flex: 1, minHeight: 34, fontSize: 12 }} onClick={() => startEditModel(m)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn gh"
                        style={{ minHeight: 34, padding: '0 10px', fontSize: 12, color: 'var(--vg-red)' }}
                        onClick={() => deleteModel(m.id)}
                        disabled={busy}
                      >
                        Del
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
