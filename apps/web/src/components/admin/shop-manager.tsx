'use client';

import { useCallback, useState } from 'react';
import type {
  AdminShopCouponRow,
  AdminShopMetrics,
  ShopCategoryView,
  ShopGiftCodeView,
  ShopOrderView,
  ShopProductView,
  ShopQuestDef,
  ShopSettingsData,
  ShopTaskSubmissionView,
  ShopUserSummary,
} from '@vigas/db';

interface AdminTaskRow {
  id: string;
  kind: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  targetUrl: string;
  icon: string;
  rewardIrt: number;
  rewardUsdMicros: number;
  repeatableDaily: boolean;
  sortOrder: number;
  enabled: boolean;
}

export interface AdminShopOverviewPayload {
  metrics: AdminShopMetrics;
  settings: ShopSettingsData;
  categories: ShopCategoryView[];
  products: ShopProductView[];
  orders: ShopOrderView[];
  tasks: AdminTaskRow[];
  coupons: AdminShopCouponRow[];
  users: ShopUserSummary[];
  taskSubmissions?: ShopTaskSubmissionView[];
  quests?: ShopQuestDef[];
  giftCodes?: ShopGiftCodeView[];
  capabilities: {
    avexpay: boolean;
    oxapay: boolean;
    stars: boolean;
    card: boolean;
    botConfigured: boolean;
  };
}

type AdminTab = 'orders' | 'products' | 'stock' | 'tasks' | 'users' | 'settings';

export function ShopManager({ initial }: { initial: AdminShopOverviewPayload | null }) {
  const [data, setData] = useState<AdminShopOverviewPayload | null>(initial);
  const [tab, setTab] = useState<AdminTab>('orders');
  const [giftForm, setGiftForm] = useState({ code: '', amountUsd: '5', maxUses: '100' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [deliveryDrafts, setDeliveryDrafts] = useState<Record<string, string>>({});

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<ShopSettingsData | null>(initial?.settings ?? null);
  const [oxapayKeyInput, setOxapayKeyInput] = useState('');

  // Stock upload state
  const [stockVariantId, setStockVariantId] = useState(initial?.products[0]?.variants[0]?.id ?? '');
  const [stockLines, setStockLines] = useState('');

  // Quick Product + Variant form
  const [prodForm, setProdForm] = useState({
    slug: '',
    categorySlug: 'ai',
    section: 'services',
    brand: 'OpenAI',
    titleFa: '',
    titleEn: '',
    subtitleFa: '',
    subtitleEn: '',
    warrantyFa: 'گارانتی کامل دوره اشتراک',
    requiresInput: true,
    inputLabelFa: 'ایمیل اکانت شما',
    variantId: '',
    variantTitleFa: '۱ ماهه اختصاصی',
    variantTitleEn: '1 Month Private',
    priceUsd: '10',
    priceIrt: '',
    costUsd: '6',
    deliveryType: 'manual',
    manualStock: '20',
  });

  // Quick Task form
  const [taskForm, setTaskForm] = useState({
    id: '',
    kind: 'follow_social',
    titleFa: '',
    titleEn: '',
    descriptionFa: '',
    targetUrl: '',
    rewardIrt: '25000',
    rewardUsd: '0.25',
    repeatableDaily: false,
  });

  // Quick Coupon form
  const [couponForm, setCouponForm] = useState({
    code: '',
    percentOff: '15',
    maxUses: '100',
    firstOrderOnly: false,
  });

  // Wallet adjust state
  const [walletDraft, setWalletDraft] = useState<{ userId: string; currency: 'irt' | 'usd'; bucket: 'cash' | 'bonus'; delta: string; note: string }>({
    userId: '',
    currency: 'irt',
    bucket: 'cash',
    delta: '100000',
    note: '',
  });

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 4000);
  }, []);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/admin/shop', { cache: 'no-store' });
    if (!res.ok) return;
    const json = (await res.json()) as AdminShopOverviewPayload;
    setData(json);
    setSettingsForm(json.settings);
  }, []);

  const runAction = async (payload: Record<string, unknown>, okMessage: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: { message?: string }; description?: string; webhookUrl?: string };
      if (!res.ok || json.ok === false) {
        flash(`❌ ${json.error?.message || json.description || 'Operation failed'}`);
        return false;
      }
      flash(`✅ ${okMessage}`);
      await refresh();
      return true;
    } finally {
      setBusy(false);
    }
  };

  if (!data || !settingsForm) {
    return (
      <div className="adm-card" style={{ padding: 24 }}>
        <p style={{ margin: 0, color: 'var(--vg-muted)' }}>
          Database is unavailable or shop tables have not initialized yet.
        </p>
      </div>
    );
  }

  const allVariants = data.products.flatMap((p) =>
    p.variants.map((v) => ({ ...v, productTitle: p.titleFa })),
  );

  const visibleOrders = data.orders.filter((o) => orderFilter === 'all' || o.status === orderFilter);
  const netProfitUsd = data.metrics.netProfitUsdMicros / 1_000_000;
  const grossUsd = data.metrics.grossUsdMicros / 1_000_000;
  const bonusRedeemedUsd = data.metrics.bonusRedeemedUsdMicros / 1_000_000;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {notice && (
        <div
          style={{
            padding: '11px 15px',
            borderRadius: 12,
            background: 'rgba(255,106,26,0.14)',
            border: '1px solid rgba(255,106,26,0.35)',
            fontWeight: 600,
            fontSize: 13.5,
          }}
        >
          {notice}
        </div>
      )}

      {/* KPI Strip — Marketing ROI & Store Pulse */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Gross Sales (Paid)</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>${grossUsd.toFixed(2)}</div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            {data.metrics.grossIrt.toLocaleString('en-US')} IRT · {data.metrics.deliveredCount} delivered
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Net Profit (After COGS)</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#4ade80', marginTop: 4 }}>${netProfitUsd.toFixed(2)}</div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            Bonus redeemed: ${bonusRedeemedUsd.toFixed(2)} ({data.metrics.marketingCoveragePct}% ROI)
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Pending Action</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#facc15', marginTop: 4 }}>
            {data.metrics.pendingReviewCount + data.metrics.paidAwaitingDeliveryCount}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            {data.metrics.pendingReviewCount} receipts · {data.metrics.paidAwaitingDeliveryCount} to deliver
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>TG Store Users & Gate</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{data.metrics.totalUsers}</div>
          <div style={{ fontSize: 11.5, color: '#4ade80' }}>
            {data.metrics.gateVerifiedUsers} joined Channel + Group
          </div>
        </div>
      </div>

      {/* Quick Storefront Links & Tab Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'orders', label: `Orders (${data.orders.length})` },
              { id: 'products', label: `Products (${data.products.length})` },
              { id: 'stock', label: 'Auto-Stock Pool' },
              { id: 'tasks', label: `Tasks & Coupons (${data.tasks.length})` },
              { id: 'users', label: `Users & Wallets (${data.users.length})` },
              { id: 'settings', label: 'Settings & Bot' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`btn ${tab === t.id ? 'primary' : 'ghost'}`}
              style={{ padding: '7px 13px', fontSize: 13 }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href="/tg-shop" target="_blank" rel="noreferrer" className="btn ghost" style={{ padding: '7px 12px', fontSize: 12.5 }}>
            Open Mini App (/tg-shop) ↗
          </a>
          <a href="/shop" target="_blank" rel="noreferrer" className="btn ghost" style={{ padding: '7px 12px', fontSize: 12.5 }}>
            Open Web Store (/shop) ↗
          </a>
        </div>
      </div>

      {/* ── TAB 1: ORDERS ─────────────────────────────────────────────────── */}
      {tab === 'orders' && (
        <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['all', 'pending_review', 'paid', 'awaiting_payment', 'delivered', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                className={`btn ${orderFilter === st ? 'primary' : 'ghost'}`}
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => setOrderFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          {visibleOrders.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--vg-muted)', textAlign: 'center' }}>No orders in this filter.</div>
          ) : (
            visibleOrders.map((ord) => (
              <div
                key={ord.id}
                style={{
                  border: '1px solid var(--vg-line)',
                  borderRadius: 14,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <code style={{ fontWeight: 700 }}>{ord.id}</code>
                    <span className="adm-pill orange">{ord.status}</span>
                    <span className="adm-pill">{ord.paymentMethod}</span>
                    <span style={{ fontSize: 12, color: 'var(--vg-muted)' }}>
                      User: {ord.userDisplay || ord.userId} {ord.tgId ? `(TG:${ord.tgId})` : ''}
                    </span>
                  </div>
                  <strong>
                    {ord.currency === 'irt'
                      ? `${ord.payableIrt.toLocaleString('en-US')} IRT`
                      : `$${(ord.payableUsdMicros / 1_000_000).toFixed(2)}`}
                  </strong>
                </div>

                <div style={{ fontWeight: 700 }}>
                  {ord.titleFa} {ord.qty > 1 ? `×${ord.qty}` : ''}
                </div>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--vg-muted)' }}>
                  {ord.customerInput && <span>Target Input: <strong style={{ color: 'var(--vg-ink)' }}>{ord.customerInput}</strong></span>}
                  {ord.paymentRef && <span>Receipt / Ref: <code style={{ color: 'var(--vg-ink)' }}>{ord.paymentRef}</code></span>}
                  {ord.cardLast4 && <span>Card Last4: <code>{ord.cardLast4}</code></span>}
                  {ord.couponCode && <span>Coupon: <code>{ord.couponCode}</code></span>}
                </div>

                {ord.deliveryPayload && (
                  <pre style={{ margin: 0, padding: 10, borderRadius: 10, background: 'rgba(34,197,94,0.08)', fontSize: 12, whiteSpace: 'pre-wrap' }}>
                    {ord.deliveryPayload}
                  </pre>
                )}

                {ord.status !== 'delivered' && ord.status !== 'rejected' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      className="inp"
                      style={{ flex: 1, minWidth: 240 }}
                      placeholder="Delivery credentials / voucher / activation confirmation note..."
                      value={deliveryDrafts[ord.id] ?? ''}
                      onChange={(e) => setDeliveryDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          {
                            action: deliveryDrafts[ord.id]?.trim() ? 'deliver_order' : 'approve_order',
                            orderId: ord.id,
                            deliveryPayload: deliveryDrafts[ord.id]?.trim() || '',
                          },
                          `Order ${ord.id} approved/delivered`,
                        )
                      }
                    >
                      ✅ Approve & Deliver
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      disabled={busy}
                      onClick={() => runAction({ action: 'reject_order', orderId: ord.id }, `Order ${ord.id} rejected & refunded`)}
                    >
                      ❌ Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ── TAB 2: PRODUCTS & VARIANTS ────────────────────────────────────── */}
      {tab === 'products' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <strong style={{ fontSize: 15 }}>Catalog Products ({data.products.length})</strong>
            {data.products.map((p) => (
              <div key={p.slug} style={{ border: '1px solid var(--vg-line)', borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <strong>{p.titleFa}</strong> <code style={{ fontSize: 11.5 }}>{p.slug}</code>
                    <div style={{ fontSize: 12, color: 'var(--vg-muted)' }}>{p.brand} · {p.categorySlug} · Sold: {p.soldCount}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      onClick={() =>
                        runAction(
                          { action: 'save_product', product: { ...p, enabled: !p.enabled } },
                          `${p.slug} ${p.enabled ? 'hidden' : 'enabled'}`,
                        )
                      }
                    >
                      {p.enabled ? 'Hide' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      onClick={() => runAction({ action: 'delete_product', slug: p.slug }, `Deleted ${p.slug}`)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {p.variants.map((v) => (
                    <span key={v.id} className="adm-pill" style={{ fontSize: 11.5 }}>
                      {v.titleEn} · ${(v.priceUsdMicros / 1_000_000).toFixed(2)} / {v.resolvedIrt.toLocaleString('en-US')} IRT · Stock: {v.availableStock}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: 15 }}>Add / Update Product & Plan</strong>
            <input className="inp" placeholder="Product slug (e.g. grok-super)" value={prodForm.slug} onChange={(e) => setProdForm({ ...prodForm, slug: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="Brand (e.g. xAI)" value={prodForm.brand} onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })} />
              <select className="inp" value={prodForm.categorySlug} onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}>
                {data.categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.titleEn}</option>
                ))}
              </select>
            </div>
            <input className="inp" placeholder="Persian Title (عنوان فارسی)" value={prodForm.titleFa} onChange={(e) => setProdForm({ ...prodForm, titleFa: e.target.value })} />
            <input className="inp" placeholder="English Title" value={prodForm.titleEn} onChange={(e) => setProdForm({ ...prodForm, titleEn: e.target.value })} />
            <input className="inp" placeholder="Persian Subtitle" value={prodForm.subtitleFa} onChange={(e) => setProdForm({ ...prodForm, subtitleFa: e.target.value })} />
            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>Initial Plan / Variant</strong>
            <input className="inp" placeholder="Variant ID (e.g. grok-super-1m)" value={prodForm.variantId} onChange={(e) => setProdForm({ ...prodForm, variantId: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="Plan Title FA" value={prodForm.variantTitleFa} onChange={(e) => setProdForm({ ...prodForm, variantTitleFa: e.target.value })} />
              <input className="inp" placeholder="Plan Title EN" value={prodForm.variantTitleEn} onChange={(e) => setProdForm({ ...prodForm, variantTitleEn: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input className="inp" type="number" step="0.1" placeholder="Price USD" value={prodForm.priceUsd} onChange={(e) => setProdForm({ ...prodForm, priceUsd: e.target.value })} />
              <input className="inp" type="number" placeholder="Manual IRT (opt)" value={prodForm.priceIrt} onChange={(e) => setProdForm({ ...prodForm, priceIrt: e.target.value })} />
              <input className="inp" type="number" step="0.1" placeholder="COGS USD" value={prodForm.costUsd} onChange={(e) => setProdForm({ ...prodForm, costUsd: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select className="inp" value={prodForm.deliveryType} onChange={(e) => setProdForm({ ...prodForm, deliveryType: e.target.value })}>
                <option value="manual">Manual Activation</option>
                <option value="auto_stock">Auto-Stock Code Pool</option>
                <option value="vigas_credit">Auto Vigas API Credit</option>
              </select>
              <input className="inp" type="number" placeholder="Stock qty" value={prodForm.manualStock} onChange={(e) => setProdForm({ ...prodForm, manualStock: e.target.value })} />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={async () => {
                const ok1 = await runAction(
                  {
                    action: 'save_product',
                    product: {
                      slug: prodForm.slug,
                      categorySlug: prodForm.categorySlug,
                      section: prodForm.section,
                      brand: prodForm.brand,
                      titleFa: prodForm.titleFa,
                      titleEn: prodForm.titleEn || prodForm.titleFa,
                      subtitleFa: prodForm.subtitleFa,
                      subtitleEn: prodForm.subtitleEn || prodForm.subtitleFa,
                      warrantyFa: prodForm.warrantyFa,
                      requiresInput: prodForm.requiresInput,
                      inputLabelFa: prodForm.inputLabelFa,
                      inputLabelEn: 'Your account email / username',
                    },
                  },
                  `Product ${prodForm.slug} saved`,
                );
                if (ok1 && prodForm.variantId.trim()) {
                  await runAction(
                    {
                      action: 'save_variant',
                      variant: {
                        id: prodForm.variantId,
                        productSlug: prodForm.slug,
                        titleFa: prodForm.variantTitleFa,
                        titleEn: prodForm.variantTitleEn,
                        priceUsd: Number(prodForm.priceUsd || 5),
                        priceIrt: prodForm.priceIrt ? Number(prodForm.priceIrt) : null,
                        costUsd: Number(prodForm.costUsd || 0),
                        deliveryType: prodForm.deliveryType,
                        manualStock: Number(prodForm.manualStock || 20),
                      },
                    },
                    `Variant ${prodForm.variantId} saved`,
                  );
                }
              }}
            >
              Save Product & Plan
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 3: ENCRYPTED AUTO-STOCK POOL ──────────────────────────────── */}
      {tab === 'stock' && (
        <div className="adm-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 680 }}>
          <strong style={{ fontSize: 16 }}>Encrypted Instant-Delivery Stock Pool (AES-256-GCM)</strong>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--vg-muted)' }}>
            Paste one coupon link, gift-card code, or account credential per line. When an order for this plan is paid, Vigas automatically pops and delivers the next code within 1 second.
          </p>
          <select className="inp" value={stockVariantId} onChange={(e) => setStockVariantId(e.target.value)}>
            {allVariants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.productTitle} — {v.titleEn} (Stock: {v.availableStock})
              </option>
            ))}
          </select>
          <textarea
            className="inp"
            rows={7}
            placeholder="CODE-1111-2222&#10;https://linkedin.com/premium/redeem/xyz&#10;user@mail.com:password123"
            value={stockLines}
            onChange={(e) => setStockLines(e.target.value)}
          />
          <button
            type="button"
            className="btn primary"
            disabled={busy || !stockVariantId || !stockLines.trim()}
            onClick={async () => {
              const ok = await runAction({ action: 'add_stock', variantId: stockVariantId, rawLines: stockLines }, 'Stock codes encrypted & added');
              if (ok) setStockLines('');
            }}
          >
            Encrypt & Upload to Stock Pool
          </button>
        </div>
      )}

      {/* ── TAB 4: TASKS & COUPONS ────────────────────────────────────────── */}
      {tab === 'tasks' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Earn Tasks ({data.tasks.length})</strong>
            {data.tasks.map((t) => (
              <div key={t.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>{t.titleFa}</strong>
                  <div style={{ fontSize: 12, color: 'var(--vg-muted)' }}>
                    +{t.rewardIrt.toLocaleString('en-US')} IRT · +${(t.rewardUsdMicros / 1_000_000).toFixed(2)}
                  </div>
                </div>
                <button type="button" className="btn ghost" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={() => runAction({ action: 'delete_task', id: t.id }, 'Task deleted')}>
                  Delete
                </button>
              </div>
            ))}
            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>Add Task</strong>
            <input className="inp" placeholder="Task ID (e.g. join_instagram)" value={taskForm.id} onChange={(e) => setTaskForm({ ...taskForm, id: e.target.value })} />
            <input className="inp" placeholder="Title FA" value={taskForm.titleFa} onChange={(e) => setTaskForm({ ...taskForm, titleFa: e.target.value })} />
            <input className="inp" placeholder="Title EN" value={taskForm.titleEn} onChange={(e) => setTaskForm({ ...taskForm, titleEn: e.target.value })} />
            <input className="inp" placeholder="Target URL (https://...)" value={taskForm.targetUrl} onChange={(e) => setTaskForm({ ...taskForm, targetUrl: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" type="number" placeholder="Reward IRT" value={taskForm.rewardIrt} onChange={(e) => setTaskForm({ ...taskForm, rewardIrt: e.target.value })} />
              <input className="inp" type="number" step="0.05" placeholder="Reward USD" value={taskForm.rewardUsd} onChange={(e) => setTaskForm({ ...taskForm, rewardUsd: e.target.value })} />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  {
                    action: 'save_task',
                    task: {
                      ...taskForm,
                      rewardIrt: Number(taskForm.rewardIrt || 0),
                      rewardUsd: Number(taskForm.rewardUsd || 0),
                    },
                  },
                  'Task saved',
                )
              }
            >
              Save Task
            </button>
          </div>

          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Promo Coupons ({data.coupons.length})</strong>
            {data.coupons.map((c) => (
              <div key={c.code} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <code>{c.code}</code> — {c.percentOff}% OFF (used {c.usedCount}/{c.maxUses ?? '∞'})
                </div>
                <button type="button" className="btn ghost" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={() => runAction({ action: 'delete_coupon', code: c.code }, 'Coupon deleted')}>
                  Delete
                </button>
              </div>
            ))}
            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>Add Promo Code</strong>
            <input className="inp" placeholder="CODE (e.g. BLACKFRIDAY)" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" type="number" placeholder="% OFF" value={couponForm.percentOff} onChange={(e) => setCouponForm({ ...couponForm, percentOff: e.target.value })} />
              <input className="inp" type="number" placeholder="Max uses" value={couponForm.maxUses} onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })} />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  {
                    action: 'save_coupon',
                    coupon: {
                      code: couponForm.code,
                      kind: 'percent',
                      percentOff: Number(couponForm.percentOff || 10),
                      maxUses: Number(couponForm.maxUses || 0) || null,
                      firstOrderOnly: couponForm.firstOrderOnly,
                    },
                  },
                  'Coupon saved',
                )
              }
            >
              Save Coupon
            </button>
          </div>

          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Task Review Queue ({(data.taskSubmissions ?? []).filter((s) => s.status === 'review').length} pending)</strong>
            {(data.taskSubmissions ?? []).length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--vg-muted)' }}>No task submissions yet.</div>
            ) : (
              (data.taskSubmissions ?? []).slice(0, 20).map((s) => (
                <div key={s.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{s.taskTitleFa}</strong>
                    <div style={{ fontSize: 12, color: 'var(--vg-muted)' }}>
                      {s.userDisplay} · {s.submittedEmail || 'Bot check'} · <b>{s.status}</b>
                    </div>
                  </div>
                  {s.status === 'review' && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn primary"
                        style={{ padding: '4px 9px', fontSize: 11.5 }}
                        disabled={busy}
                        onClick={() => runAction({ action: 'review_task_submission', submissionId: s.id, decision: 'approve' }, 'Approved & rewarded')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        style={{ padding: '4px 9px', fontSize: 11.5 }}
                        disabled={busy}
                        onClick={() => runAction({ action: 'review_task_submission', submissionId: s.id, decision: 'reject' }, 'Rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Reward Boxes / Quests ({(data.quests ?? []).length})</strong>
            {(data.quests ?? []).map((q) => (
              <div key={q.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>{q.title.fa}</strong>
                  <div style={{ fontSize: 12, color: 'var(--vg-muted)' }}>
                    {q.title.en} · ${q.valueUsd} · {q.tasks.length} tasks
                  </div>
                </div>
                <button
                  type="button"
                  className="btn ghost"
                  style={{ padding: '4px 9px', fontSize: 11.5 }}
                  disabled={busy}
                  onClick={() => runAction({ action: 'toggle_quest', id: q.id, enabled: !q.enabled }, `Box ${q.enabled ? 'disabled' : 'enabled'}`)}
                >
                  {q.enabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong>Wallet Gift Codes ({(data.giftCodes ?? []).length})</strong>
            {(data.giftCodes ?? []).map((g) => (
              <div key={g.code} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <code>{g.code}</code> — ${(g.amountUsdMicros / 1_000_000).toFixed(2)} (used {g.usedCount}/{g.maxUses ?? '∞'})
                </div>
                <button type="button" className="btn ghost" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={() => runAction({ action: 'delete_gift_code', code: g.code }, 'Gift code deleted')}>
                  Delete
                </button>
              </div>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 0.8fr', gap: 8 }}>
              <input className="inp" placeholder="CODE (e.g. VIGAS10)" value={giftForm.code} onChange={(e) => setGiftForm({ ...giftForm, code: e.target.value })} />
              <input className="inp" type="number" step="0.5" placeholder="$ USD" value={giftForm.amountUsd} onChange={(e) => setGiftForm({ ...giftForm, amountUsd: e.target.value })} />
              <input className="inp" type="number" placeholder="Max uses" value={giftForm.maxUses} onChange={(e) => setGiftForm({ ...giftForm, maxUses: e.target.value })} />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || !giftForm.code.trim()}
              onClick={async () => {
                const ok = await runAction(
                  { action: 'save_gift_code', code: giftForm.code, amountUsd: Number(giftForm.amountUsd || 5), maxUses: Number(giftForm.maxUses || 0) || null },
                  'Gift code saved',
                );
                if (ok) setGiftForm({ code: '', amountUsd: '5', maxUses: '100' });
              }}
            >
              Save Gift Code
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 5: USERS & WALLETS ────────────────────────────────────────── */}
      {tab === 'users' && (
        <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong>Shop Users & Wallet Adjuster ({data.users.length})</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <select className="inp" value={walletDraft.userId} onChange={(e) => setWalletDraft({ ...walletDraft, userId: e.target.value })}>
              <option value="">Select user…</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} ({u.tgUsername ? `@${u.tgUsername}` : u.id})
                </option>
              ))}
            </select>
            <select className="inp" value={walletDraft.currency} onChange={(e) => setWalletDraft({ ...walletDraft, currency: e.target.value as 'irt' | 'usd' })}>
              <option value="irt">IRT (Toman)</option>
              <option value="usd">USD</option>
            </select>
            <select className="inp" value={walletDraft.bucket} onChange={(e) => setWalletDraft({ ...walletDraft, bucket: e.target.value as 'cash' | 'bonus' })}>
              <option value="cash">Cash Bucket</option>
              <option value="bonus">Bonus Bucket</option>
            </select>
            <input className="inp" type="number" placeholder="Delta (+/-)" value={walletDraft.delta} onChange={(e) => setWalletDraft({ ...walletDraft, delta: e.target.value })} />
            <button
              type="button"
              className="btn primary"
              disabled={busy || !walletDraft.userId}
              onClick={() => runAction({ action: 'adjust_wallet', ...walletDraft, delta: Number(walletDraft.delta) }, 'Wallet adjusted')}
            >
              Apply Delta
            </button>
          </div>

          {data.users.map((u) => (
            <div key={u.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
              <div>
                <strong>{u.firstName}</strong> {u.tgUsername ? `@${u.tgUsername}` : ''} · <code>{u.edition.toUpperCase()}</code> · Gate:{' '}
                {u.channelJoined && u.groupJoined ? '✅' : '⏳'} · Refs: {u.referralCount}
              </div>
              <div>
                IRT: <strong>{u.wallet.cashIrt.toLocaleString('en-US')}</strong> (+{u.wallet.bonusIrt.toLocaleString('en-US')} bonus) · USD:{' '}
                <strong>${(u.wallet.cashUsdMicros / 1_000_000).toFixed(2)}</strong> (+${(u.wallet.bonusUsdMicros / 1_000_000).toFixed(2)})
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── TAB 6: SETTINGS & BOT WEBHOOK ─────────────────────────────────── */}
      {tab === 'settings' && (
        <div className="adm-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 780 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <strong style={{ fontSize: 16 }}>Storefront, Gate, Bank Card & Telegram Bot Settings</strong>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => runAction({ action: 'register_webhook' }, 'Telegram Bot Webhook registered at /api/telegram/shop-webhook')}
            >
              🤖 Register Telegram Webhook
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
            <span className="adm-pill">Bot Token: {data.capabilities.botConfigured ? '✅ Ready' : '⚠️ Set TELEGRAM_SHOP_BOT_TOKEN'}</span>
            <span className="adm-pill">AvexPay: {data.capabilities.avexpay ? '✅ Connected' : '⚠️ Missing AVEXPAY_API_KEY'}</span>
            <span className="adm-pill">OxaPay: {data.capabilities.oxapay ? '✅ Configured' : 'Optional'}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Bot Username (without @)
              <input className="inp" value={settingsForm.botUsername} onChange={(e) => setSettingsForm({ ...settingsForm, botUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Support Username (without @)
              <input className="inp" value={settingsForm.supportUsername} onChange={(e) => setSettingsForm({ ...settingsForm, supportUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Mandatory Channel Username
              <input className="inp" value={settingsForm.channelUsername} onChange={(e) => setSettingsForm({ ...settingsForm, channelUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Channel Invite URL
              <input className="inp" value={settingsForm.channelUrl} onChange={(e) => setSettingsForm({ ...settingsForm, channelUrl: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Mandatory Group Username
              <input className="inp" value={settingsForm.groupUsername} onChange={(e) => setSettingsForm({ ...settingsForm, groupUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Group Invite URL
              <input className="inp" value={settingsForm.groupUrl} onChange={(e) => setSettingsForm({ ...settingsForm, groupUrl: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              USD → Toman Rate
              <input className="inp" type="number" value={settingsForm.usdToIrtRate} onChange={(e) => setSettingsForm({ ...settingsForm, usdToIrtRate: Number(e.target.value) })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Max Bonus Usage % per Order
              <input className="inp" type="number" value={settingsForm.maxBonusPct} onChange={(e) => setSettingsForm({ ...settingsForm, maxBonusPct: Number(e.target.value) })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Referral Commission % (1st Order)
              <input className="inp" type="number" value={settingsForm.referralPct} onChange={(e) => setSettingsForm({ ...settingsForm, referralPct: Number(e.target.value) })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Bank Card Number (شماره کارت)
              <input className="inp" value={settingsForm.cardNumber} onChange={(e) => setSettingsForm({ ...settingsForm, cardNumber: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Card Holder Name
              <input className="inp" value={settingsForm.cardHolder} onChange={(e) => setSettingsForm({ ...settingsForm, cardHolder: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              OxaPay Merchant API Key (optional)
              <input
                className="inp"
                type="password"
                placeholder={settingsForm.hasOxapayKey ? '•••••••• (saved)' : 'Paste OxaPay Merchant Key'}
                value={oxapayKeyInput}
                onChange={(e) => setOxapayKeyInput(e.target.value)}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Promo Code
              <input className="inp" value={settingsForm.promoCode} onChange={(e) => setSettingsForm({ ...settingsForm, promoCode: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              Promo Banner (Persian)
              <input className="inp" value={settingsForm.promoBannerFa} onChange={(e) => setSettingsForm({ ...settingsForm, promoBannerFa: e.target.value })} />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={settingsForm.requireJoinTg}
                onChange={(e) => setSettingsForm({ ...settingsForm, requireJoinTg: e.target.checked })}
              />
              Require Channel + Group Join in Telegram Mini App
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={settingsForm.requireJoinWeb}
                onChange={(e) => setSettingsForm({ ...settingsForm, requireJoinWeb: e.target.checked })}
              />
              Require Join Gate in Browser Preview
            </label>
          </div>

          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() =>
              runAction(
                {
                  action: 'save_settings',
                  settings: {
                    ...settingsForm,
                    ...(oxapayKeyInput.trim() ? { oxapayMerchantKey: oxapayKeyInput.trim() } : {}),
                  },
                },
                'Shop settings saved',
              )
            }
          >
            Save All Shop Settings
          </button>
        </div>
      )}
    </div>
  );
}
