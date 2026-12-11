'use client';

import { useState } from 'react';

export interface ReportRow {
  id: string;
  modelId: string | null;
  reason: string;
  comment: string | null;
  prompt: string | null;
  answer: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
  email: string | null;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function ReportsManager({ initial }: { initial: ReportRow[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setStatus = async (id: string, status: ReportRow['status']) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the report.');
    } finally {
      setBusy(null);
    }
  };

  if (rows.length === 0) return <p style={{ color: 'var(--vg-ink3)' }}>No reports yet.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {error ? <p style={{ color: 'var(--vg-red, #d33)' }}>{error}</p> : null}
      {rows.map((r) => (
        <div key={r.id} className="adm-card" style={{ padding: 16, opacity: r.status === 'open' ? 1 : 0.6 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 13, color: 'var(--vg-ink3)' }}>
            <strong style={{ color: 'var(--vg-ink)' }}>{r.reason}</strong>
            <span>{r.modelId ?? 'unknown model'}</span>
            <span>{r.email ?? 'deleted user'}</span>
            <span>{new Date(r.createdAt).toLocaleString()}</span>
            <span>{r.status}</span>
          </div>
          {r.comment ? <p style={{ margin: '8px 0 0' }}>“{r.comment}”</p> : null}
          {r.prompt ? (
            <p style={{ margin: '8px 0 0', fontSize: 13 }}>
              <b>Prompt:</b> {clip(r.prompt, 400)}
            </p>
          ) : null}
          <p style={{ margin: '8px 0 0', fontSize: 13, whiteSpace: 'pre-wrap' }}>
            <b>Answer:</b> {clip(r.answer, 1200)}
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {r.status !== 'reviewed' ? (
              <button type="button" className="btn gh" disabled={busy === r.id} onClick={() => setStatus(r.id, 'reviewed')}>
                Mark reviewed
              </button>
            ) : null}
            {r.status !== 'dismissed' ? (
              <button type="button" className="btn gh" disabled={busy === r.id} onClick={() => setStatus(r.id, 'dismissed')}>
                Dismiss
              </button>
            ) : null}
            {r.status !== 'open' ? (
              <button type="button" className="btn gh" disabled={busy === r.id} onClick={() => setStatus(r.id, 'open')}>
                Reopen
              </button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
