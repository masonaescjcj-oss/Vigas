'use client';

import { useCallback, useMemo, useState } from 'react';
import type {
  AdminShopCouponRow,
  AdminShopMetrics,
  ShopCategoryView,
  ShopDeliveryType,
  ShopFigmaTaskDef,
  ShopGiftCodeView,
  ShopOrderView,
  ShopPriceMode,
  ShopPrizeSpec,
  ShopProductView,
  ShopQuestDef,
  ShopSection,
  ShopSettingsData,
  ShopSupplierType,
  ShopTaskSubmissionView,
  ShopUserSummary,
} from '@vigas/db';
import type { ProdSellerStatusPayload } from '@/lib/admin-shop-server';

interface AdminTaskRow {
  id: string;
  kind: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  targetUrl: string;
  icon: string;
  imageUrl?: string;
  handle?: string;
  color?: string;
  needsEmail?: boolean;
  instant?: boolean;
  prizeType?: 'cash' | 'product' | 'discount' | 'none';
  prizePayload?: Record<string, unknown> | null;
  rewardIrt: number;
  rewardUsdMicros: number;
  repeatableDaily: boolean;
  sortOrder: number;
  enabled: boolean;
}

export interface AdminShopOverviewPayload {
  dbUnavailable?: boolean;
  dbError?: string;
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
  prodseller?: ProdSellerStatusPayload;
  capabilities: {
    avexpay: boolean;
    oxapay: boolean;
    stars: boolean;
    card: boolean;
    botConfigured: boolean;
  };
}

type AdminTab = 'prodseller' | 'products' | 'orders' | 'tasks' | 'stock' | 'users' | 'settings';

function calcMarginSellingUsd(costUsd: number, marginPct: number): number {
  if (!Number.isFinite(costUsd) || costUsd <= 0) return 0;
  const raw = costUsd * (1 + Math.max(0, marginPct) / 100);
  return Math.max(0.05, Math.round(raw * 100) / 100);
}

function ImageUploadField({
  label,
  value,
  onChange,
  onFlash,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onFlash: (msg: string) => void;
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onFlash('❌ حداکثر حجم مجاز عکس ۲ مگابایت است.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/shop/media', { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: { message?: string } };
      if (!res.ok || !json.ok || !json.url) {
        onFlash(`❌ ${json.error?.message || 'آپلود تصویر ناموفق بود (دیتابیس را بررسی کنید).'}`);
        return;
      }
      onChange(json.url);
      onFlash('✅ تصویر با موفقیت آپلود شد.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 12, color: 'var(--vg-muted)' }}>{label}</span>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="preview"
            style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--vg-line)' }}
          />
        ) : (
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 10,
              border: '1px dashed var(--vg-line)',
              display: 'grid',
              placeItems: 'center',
              fontSize: 11,
              color: 'var(--vg-muted)',
            }}
          >
            IMG
          </div>
        )}
        <input
          className="inp"
          style={{ flex: 1, minWidth: 160 }}
          placeholder="https://... یا آپلود فایل"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <label className="btn ghost" style={{ padding: '7px 11px', fontSize: 12, cursor: disabled || uploading ? 'not-allowed' : 'pointer' }}>
          {uploading ? 'در حال آپلود…' : '📷 آپلود عکس'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            style={{ display: 'none' }}
            disabled={disabled || uploading}
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {value && (
          <button type="button" className="btn ghost" style={{ padding: '7px 9px', fontSize: 11.5 }} onClick={() => onChange('')}>
            حذف
          </button>
        )}
      </div>
    </div>
  );
}

export function ShopManager({ initial }: { initial: AdminShopOverviewPayload | null }) {
  const [data, setData] = useState<AdminShopOverviewPayload | null>(initial);
  const [tab, setTab] = useState<AdminTab>('prodseller');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // ProdSeller tab controls
  const [psSearch, setPsSearch] = useState('');
  const [psStockFilter, setPsStockFilter] = useState<'all' | 'in_stock' | 'email'>('in_stock');
  const [psMarginPct, setPsMarginPct] = useState(String(initial?.settings?.defaultProfitMarginPct ?? 30));
  const [psReplaceSeeds, setPsReplaceSeeds] = useState(true);
  const [psSelected, setPsSelected] = useState<Record<string, boolean>>({});

  // Orders filter & drafts
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [deliveryDrafts, setDeliveryDrafts] = useState<Record<string, string>>({});

  // Settings form
  const [settingsForm, setSettingsForm] = useState<ShopSettingsData | null>(initial?.settings ?? null);
  const [oxapayKeyInput, setOxapayKeyInput] = useState('');
  const [prodsellerKeyInput, setProdsellerKeyInput] = useState('');

  // Stock upload
  const [stockVariantId, setStockVariantId] = useState(initial?.products[0]?.variants[0]?.id ?? '');
  const [stockLines, setStockLines] = useState('');

  // Product search + full editor
  const [prodSearch, setProdSearch] = useState('');
  const [prodForm, setProdForm] = useState({
    slug: '',
    categorySlug: 'ai',
    section: 'services' as ShopSection,
    brand: 'OpenAI',
    brandColor: '#ff5b1f',
    imageUrl: '',
    supplierType: 'manual' as ShopSupplierType,
    supplierProductId: '',
    priceMode: 'margin_auto' as ShopPriceMode,
    profitMarginPct: String(initial?.settings?.defaultProfitMarginPct ?? 30),
    titleFa: '',
    titleEn: '',
    subtitleFa: '',
    subtitleEn: '',
    warrantyFa: 'گارانتی کامل دوره اشتراک',
    warrantyEn: 'Full warranty',
    deliverableTitleFa: 'اکانت اختصاصی آماده تحویل آنی (ایمیل + رمز عبور)',
    deliverableTitleEn: 'Private account credentials (instant delivery)',
    deliverableFormatSample: 'email | password | 2FA',
    postPurchaseNoteFa: 'بلافاصله پس از پرداخت، اطلاعات تحویل روی صفحه و در ربات تلگرام ارسال می‌شود.',
    postPurchaseNoteEn: 'Delivered instantly on screen, in Orders, and via Telegram bot.',
    requiresInput: false,
    inputLabelFa: 'ایمیل اکانت شما',
    inputLabelEn: 'Your account email',
    inputPlaceholder: 'you@gmail.com',
    variantId: '',
    variantTitleFa: '۱ ماهه اختصاصی',
    variantTitleEn: '1 Month',
    costUsd: '4',
    priceUsd: '5.2',
    priceIrt: '',
    deliveryType: 'manual' as ShopDeliveryType,
    manualStock: '25',
  });

  // Task full editor
  const [taskForm, setTaskForm] = useState({
    id: '',
    kind: 'channel',
    titleFa: '',
    titleEn: '',
    descriptionFa: '',
    descriptionEn: '',
    handle: '@VigasChannel',
    targetUrl: 'https://t.me/VigasChannel',
    imageUrl: '',
    color: '#2aabee',
    needsEmail: false,
    instant: false,
    prizeType: 'cash' as 'cash' | 'product' | 'discount' | 'none',
    discountPercent: '20',
    prizeProductId: 'vigas-api',
    prizeLabelFa: 'اشتراک هدیه ۱ ماهه',
    rewardIrt: '30000',
    rewardUsd: '0.3',
    repeatableDaily: false,
  });

  // Reward Box (Quest) full editor
  const [questForm, setQuestForm] = useState({
    id: '',
    titleFa: '',
    titleEn: '',
    descFa: '',
    descEn: '',
    imageUrl: '',
    theme: 'linear-gradient(140deg,#3a1608 0%,#ff5b1f 60%,#ffb27a 100%)',
    endsFa: '۵ روز باقی‌مانده',
    endsEn: '5 days left',
    tagFa: 'جدید',
    valueUsd: '15',
    prizeType: 'discount' as 'cash' | 'discount' | 'product',
    discountPercent: '30',
    productId: 'vigas-api',
    prizeLabelFa: 'اشتراک هدیه ویژه',
    subTaskTitleFa: 'عضویت در کانال رسمی ویگاس',
    subTaskHandle: '@VigasChannel',
    subTaskKind: 'channel' as 'channel' | 'group' | 'follow' | 'app',
  });

  // Coupon & gift code forms
  const [couponForm, setCouponForm] = useState({ code: '', percentOff: '15', maxUses: '100', firstOrderOnly: false });
  const [giftForm, setGiftForm] = useState({ code: '', amountUsd: '5', maxUses: '100' });

  // Wallet adjuster
  const [walletDraft, setWalletDraft] = useState<{
    userId: string;
    currency: 'irt' | 'usd';
    bucket: 'cash' | 'bonus';
    delta: string;
    note: string;
  }>({ userId: '', currency: 'irt', bucket: 'cash', delta: '100000', note: '' });

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 5000);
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
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: { message?: string };
        description?: string;
        importedProducts?: number;
        updatedVariants?: number;
      };
      if (!res.ok || json.ok === false) {
        flash(`❌ ${json.error?.message || json.description || 'Operation failed'}`);
        return false;
      }
      const extra =
        typeof json.importedProducts === 'number'
          ? ` (${json.importedProducts} محصول وارد شد)`
          : typeof json.updatedVariants === 'number'
            ? ` (${json.updatedVariants} پلن بروزرسانی شد)`
            : '';
      flash(`✅ ${okMessage}${extra}`);
      await refresh();
      return true;
    } finally {
      setBusy(false);
    }
  };

  const psProducts = useMemo(() => data?.prodseller?.products ?? [], [data?.prodseller?.products]);
  const linkedSupplierIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of data?.products ?? []) {
      if (p.supplierProductId) set.add(p.supplierProductId);
      for (const v of p.variants) {
        if (v.supplierProductId) set.add(v.supplierProductId);
      }
    }
    return set;
  }, [data?.products]);

  const filteredPsProducts = useMemo(() => {
    const q = psSearch.trim().toLowerCase();
    return psProducts.filter((item) => {
      if (psStockFilter === 'in_stock' && !item.inStock) return false;
      if (psStockFilter === 'email' && !item.requiresEmailActivation) return false;
      if (q && !`${item.name} ${item.description} ${item.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [psProducts, psSearch, psStockFilter]);

  const filteredCatalog = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return (data?.products ?? []).filter(
      (p) => !q || `${p.titleFa} ${p.titleEn} ${p.slug} ${p.brand} ${p.categorySlug}`.toLowerCase().includes(q),
    );
  }, [data?.products, prodSearch]);

  if (!data || !settingsForm) {
    return (
      <div className="adm-card" style={{ padding: 24 }}>
        <p style={{ margin: 0, color: 'var(--vg-muted)' }}>
          پنل مدیریت فروشگاه در دسترس نیست یا در حالت Preview قرار دارد.
        </p>
      </div>
    );
  }

  const usdRate = settingsForm.usdToIrtRate || 96_500;
  const parsedMargin = Math.max(0, Number(psMarginPct) || 30);
  const psBal = data.prodseller?.balance ?? null;
  const lowBalanceThreshold = settingsForm.lowBalanceAlertUsd ?? 10;
  const isLowBalance = psBal !== null && psBal.balance < lowBalanceThreshold;

  const allVariants = data.products.flatMap((p) => p.variants.map((v) => ({ ...v, productTitle: p.titleFa })));
  const visibleOrders = data.orders.filter((o) => orderFilter === 'all' || o.status === orderFilter);
  const netProfitUsd = data.metrics.netProfitUsdMicros / 1_000_000;
  const grossUsd = data.metrics.grossUsdMicros / 1_000_000;

  // Live profit calculator values for Product Editor
  const formCostNum = Number(prodForm.costUsd || 0);
  const formMarginNum = Number(prodForm.profitMarginPct || 0);
  const computedSellUsd =
    prodForm.priceMode === 'margin_auto' && formCostNum > 0
      ? calcMarginSellingUsd(formCostNum, formMarginNum)
      : Number(prodForm.priceUsd || 0);
  const computedProfitUsd = Math.max(0, computedSellUsd - formCostNum);
  const computedSellIrt = Math.round((computedSellUsd * usdRate) / 1000) * 1000;

  const loadProductIntoForm = (p: ShopProductView) => {
    const v = p.variants[0];
    setProdForm({
      slug: p.slug,
      categorySlug: p.categorySlug,
      section: p.section,
      brand: p.brand,
      brandColor: p.brandColor || '#ff5b1f',
      imageUrl: p.imageUrl || '',
      supplierType: p.supplierType || 'manual',
      supplierProductId: p.supplierProductId || v?.supplierProductId || '',
      priceMode: v?.priceMode || p.priceMode || 'margin_auto',
      profitMarginPct: String(v?.profitMarginPct ?? p.profitMarginPct ?? 30),
      titleFa: p.titleFa,
      titleEn: p.titleEn,
      subtitleFa: p.subtitleFa,
      subtitleEn: p.subtitleEn,
      warrantyFa: p.warrantyFa,
      warrantyEn: p.warrantyEn,
      deliverableTitleFa: p.deliverableTitleFa || '',
      deliverableTitleEn: p.deliverableTitleEn || '',
      deliverableFormatSample: p.deliverableFormatSample || '',
      postPurchaseNoteFa: p.postPurchaseNoteFa || '',
      postPurchaseNoteEn: p.postPurchaseNoteEn || '',
      requiresInput: p.requiresInput,
      inputLabelFa: p.inputLabelFa || 'ایمیل اکانت شما',
      inputLabelEn: p.inputLabelEn || 'Your account email',
      inputPlaceholder: p.inputPlaceholder || 'you@gmail.com',
      variantId: v?.id || `${p.slug}-default`,
      variantTitleFa: v?.titleFa || '۱ ماهه',
      variantTitleEn: v?.titleEn || '1 Month',
      costUsd: v ? (v.costUsdMicros / 1_000_000).toFixed(2) : '0',
      priceUsd: v ? (v.priceUsdMicros / 1_000_000).toFixed(2) : '5',
      priceIrt: v?.priceIrtManual ? String(v.priceIrtManual) : '',
      deliveryType: v?.deliveryType || 'manual',
      manualStock: String(v?.availableStock ?? 20),
    });
    flash(`✏️ محصول «${p.titleFa}» برای ویرایش در فرم سمت راست بارگذاری شد.`);
  };

  const loadTaskIntoForm = (t: AdminTaskRow) => {
    const payload = (t.prizePayload ?? {}) as Record<string, unknown>;
    setTaskForm({
      id: t.id,
      kind: t.kind || 'channel',
      titleFa: t.titleFa,
      titleEn: t.titleEn,
      descriptionFa: t.descriptionFa,
      descriptionEn: t.descriptionEn,
      handle: t.handle || '',
      targetUrl: t.targetUrl || '',
      imageUrl: t.imageUrl || '',
      color: t.color || '#2aabee',
      needsEmail: Boolean(t.needsEmail),
      instant: Boolean(t.instant),
      prizeType: t.prizeType || 'cash',
      discountPercent: String(payload.percent ?? 20),
      prizeProductId: String(payload.productId ?? 'vigas-api'),
      prizeLabelFa: String(payload.labelFa ?? 'اشتراک هدیه'),
      rewardIrt: String(t.rewardIrt),
      rewardUsd: (t.rewardUsdMicros / 1_000_000).toFixed(2),
      repeatableDaily: t.repeatableDaily,
    });
    flash(`✏️ تسک «${t.titleFa}» برای ویرایش بارگذاری شد.`);
  };

  const selectedPsIds = Object.entries(psSelected)
    .filter(([, checked]) => checked)
    .map(([id]) => id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {data.dbUnavailable && (
        <div
          style={{
            padding: '13px 16px',
            borderRadius: 14,
            background: 'rgba(250, 204, 21, 0.12)',
            border: '1px solid rgba(250, 204, 21, 0.4)',
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          <strong>⚠️ اتصال دیتابیس Postgres پروداکشن نیاز به آپدیت رمز دارد:</strong> کاتالوگ واقعی <b>ProdSeller ({psProducts.length} محصول)</b> هم‌اکنون زنده و متصل است و روی فروشگاه نمایش داده می‌شود؛ اما برای ذخیره دائمی ویرایش‌های ادمین (افزودن/حذف محصول، درصد سود اختصاصی، تسک و آپلود عکس)، لطفاً متغیر <code>DATABASE_URL</code> را با رمز جدید Supabase در تنظیمات Vercel به‌روزرسانی کنید.
        </div>
      )}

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

      {/* KPI Strip — ProdSeller Live Balance + Store Revenue & Profit */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 12 }}>
        <div
          className="adm-card"
          style={{
            padding: 14,
            borderColor: isLowBalance ? 'rgba(239, 68, 68, 0.55)' : 'rgba(74, 222, 128, 0.35)',
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>ProdSeller Balance (Live)</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: isLowBalance ? '#f87171' : '#4ade80' }}>
            {psBal ? `$${psBal.balance.toFixed(2)}` : data.prodseller?.configured ? 'Error' : 'Not set'}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            {psBal
              ? `@${psBal.username} · ${psBal.membership} · ${psProducts.filter((p) => p.inStock).length}/${psProducts.length} in stock`
              : data.prodseller?.error || 'Set PRODSELLER_API_KEY'}
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Live Storefront Catalog</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{data.products.length}</div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            Default margin: <b>{settingsForm.defaultProfitMarginPct}%</b> · Rate: {usdRate.toLocaleString('en-US')} IRT
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Gross Sales & Net Profit</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#4ade80', marginTop: 4 }}>${grossUsd.toFixed(2)}</div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            Profit: ${netProfitUsd.toFixed(2)} · {data.metrics.deliveredCount} delivered
          </div>
        </div>
        <div className="adm-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>Pending Action</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#facc15', marginTop: 4 }}>
            {data.metrics.pendingReviewCount + data.metrics.paidAwaitingDeliveryCount}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
            {data.metrics.pendingReviewCount} receipts · {data.metrics.paidAwaitingDeliveryCount} awaiting delivery
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'prodseller', label: `⚡ ProdSeller (${psProducts.length})` },
              { id: 'products', label: `📦 محصولات و سود (${data.products.length})` },
              { id: 'tasks', label: `🎁 تسک‌ها و باکس‌ها (${data.tasks.length})` },
              { id: 'orders', label: `🧾 سفارش‌ها (${data.orders.length})` },
              { id: 'stock', label: '🔐 انبار کد دستی' },
              { id: 'users', label: `👥 کاربران (${data.users.length})` },
              { id: 'settings', label: '⚙️ تنظیمات و ربات' },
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
            مینی‌اپ تلگرام ↗
          </a>
          <a href="/shop" target="_blank" rel="noreferrer" className="btn ghost" style={{ padding: '7px 12px', fontSize: 12.5 }}>
            فروشگاه وب ↗
          </a>
        </div>
      </div>

      {/* ── TAB 1: PRODSELLER SUPPLIER CONTROL CENTER ─────────────────────── */}
      {tab === 'prodseller' && (
        <div className="adm-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ fontSize: 16 }}>تأمین‌کننده زنده ProdSeller API v1</strong>
              <div style={{ fontSize: 12.5, color: 'var(--vg-muted)', marginTop: 3 }}>
                محصولات واقعی ProdSeller را با درصد سود دلخواه وارد فروشگاه کنید یا قیمت و موجودی همه محصولات متصل را با یک کلیک همگام‌سازی نمایید.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn ghost"
                disabled={busy}
                onClick={() => runAction({ action: 'prodseller_status' }, 'وضعیت زنده ProdSeller بروزرسانی شد')}
              >
                🔄 بروزرسانی موجودی و لیست
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={busy || data.dbUnavailable}
                onClick={() => runAction({ action: 'prodseller_sync' }, 'قیمت و موجودی محصولات متصل همگام‌سازی شد')}
              >
                ⚡ Sync قیمت و موجودی متصل‌ها
              </button>
            </div>
          </div>

          {isLowBalance && psBal && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(239,68,68,0.12)',
                border: '1px solid rgba(239,68,68,0.35)',
                fontSize: 12.5,
                color: '#fca5a5',
              }}
            >
              ⚠️ <b>هشدار کمبود موجودی ProdSeller:</b> موجودی فعلی شما <b>${psBal.balance.toFixed(2)}</b> است (کمتر از حد هشدار ${lowBalanceThreshold}). قبل از ثبت خریدهای واقعی مشتریان، حساب ProdSeller خود را شارژ کنید.
            </div>
          )}

          {/* Margin + Bulk Import Controls */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              alignItems: 'center',
              padding: 12,
              borderRadius: 12,
              border: '1px solid var(--vg-line)',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <input
              className="inp"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="جستجو در ۶۹ محصول ProdSeller (مثلاً ChatGPT, CapCut, Claude, VPN...)"
              value={psSearch}
              onChange={(e) => setPsSearch(e.target.value)}
            />
            <select
              className="inp"
              style={{ width: 155 }}
              value={psStockFilter}
              onChange={(e) => setPsStockFilter(e.target.value as 'all' | 'in_stock' | 'email')}
            >
              <option value="in_stock">فقط موجودها ({psProducts.filter((p) => p.inStock).length})</option>
              <option value="all">همه محصولات ({psProducts.length})</option>
              <option value="email">فعال‌سازی ایمیلی ({psProducts.filter((p) => p.requiresEmailActivation).length})</option>
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              درصد سود ایمپورت (%):
              <input
                className="inp"
                type="number"
                min={0}
                max={500}
                style={{ width: 78 }}
                value={psMarginPct}
                onChange={(e) => setPsMarginPct(e.target.value)}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <input type="checkbox" checked={psReplaceSeeds} onChange={(e) => setPsReplaceSeeds(e.target.checked)} />
              مخفی کردن محصولات ماک قبلی
            </label>
            <button
              type="button"
              className="btn primary"
              disabled={busy || data.dbUnavailable}
              onClick={() =>
                runAction(
                  {
                    action: 'prodseller_import',
                    marginPct: parsedMargin,
                    onlyInStock: true,
                    replaceNonSupplierSeeds: psReplaceSeeds,
                    ...(selectedPsIds.length > 0 ? { productIds: selectedPsIds } : {}),
                  },
                  selectedPsIds.length > 0
                    ? `ایمپورت ${selectedPsIds.length} محصول انتخابی با سود ${parsedMargin}%`
                    : `ایمپورت همه محصولات موجود با سود ${parsedMargin}%`,
                )
              }
            >
              {selectedPsIds.length > 0
                ? `⬇️ ایمپورت انتخاب‌شده‌ها (${selectedPsIds.length})`
                : `⬇️ ایمپورت همه موجودها (+${parsedMargin}% سود)`}
            </button>
          </div>

          {/* ProdSeller Catalog Table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 540, overflowY: 'auto' }}>
            {filteredPsProducts.map((item) => {
              const sellUsd = calcMarginSellingUsd(item.price, parsedMargin);
              const profitUsd = Math.max(0, sellUsd - item.price);
              const sellIrt = Math.round((sellUsd * usdRate) / 1000) * 1000;
              const isLinked = linkedSupplierIds.has(item.id);
              const checked = Boolean(psSelected[item.id]);
              return (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid var(--vg-line)',
                    borderRadius: 12,
                    padding: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setPsSelected((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                  />
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      style={{ width: 44, height: 36, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--vg-line)' }}
                    />
                  ) : (
                    <div style={{ width: 44, height: 36, borderRadius: 8, background: 'rgba(255,255,255,0.06)', display: 'grid', placeItems: 'center', fontSize: 10 }}>
                      PS
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 13.5 }}>{item.name}</strong>
                      <span className="adm-pill" style={{ fontSize: 10.5, color: item.inStock ? '#4ade80' : '#f87171' }}>
                        {item.inStock ? 'موجود' : 'ناموجود'}
                      </span>
                      {item.requiresEmailActivation && (
                        <span className="adm-pill orange" style={{ fontSize: 10.5 }}>
                          نیاز به ایمیل مشتری
                        </span>
                      )}
                      {isLinked && (
                        <span className="adm-pill" style={{ fontSize: 10.5, color: '#60a5fa' }}>
                          متصل در فروشگاه
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--vg-muted)', marginTop: 2 }}>
                      فروش تأمین‌کننده: {item.sold.toLocaleString('en-US')} · تحویل: {item.delivery?.type || 'instant'} · ID: <code>{item.id.slice(-6)}</code>
                    </div>
                  </div>
                  <div style={{ textAlign: 'end', fontSize: 12, minWidth: 185 }}>
                    <div>
                      خرید: <b>${item.price.toFixed(2)}</b> → فروش: <b style={{ color: '#4ade80' }}>${sellUsd.toFixed(2)}</b>
                    </div>
                    <div style={{ color: 'var(--vg-muted)', fontSize: 11 }}>
                      سود: +${profitUsd.toFixed(2)} ({parsedMargin}%) · {sellIrt.toLocaleString('fa-IR')} تومان
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    disabled={busy || data.dbUnavailable}
                    onClick={() =>
                      runAction(
                        {
                          action: 'prodseller_import',
                          productIds: [item.id],
                          marginPct: parsedMargin,
                          onlyInStock: false,
                        },
                        `محصول ${item.name} اضافه شد`,
                      )
                    }
                  >
                    + افزودن
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 2: PRODUCTS, PROFIT MARGIN %, IMAGES & POST-PURCHASE DELIVERY ── */}
      {tab === 'products' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) minmax(340px, 1fr)', gap: 16, alignItems: 'start' }}>
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>کاتالوگ محصولات ({filteredCatalog.length})</strong>
              <input
                className="inp"
                style={{ width: 220 }}
                placeholder="جستجو نام یا اسلاگ..."
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 740, overflowY: 'auto' }}>
              {filteredCatalog.map((p) => (
                <div
                  key={p.slug}
                  style={{
                    border: '1px solid var(--vg-line)',
                    borderRadius: 12,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    opacity: p.enabled ? 1 : 0.55,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.imageUrl}
                          alt={p.titleEn}
                          style={{ width: 46, height: 38, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--vg-line)', flexShrink: 0 }}
                        />
                      ) : (
                        <div style={{ width: 46, height: 38, borderRadius: 8, background: p.brandColor || '#ff5b1f', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 12, flexShrink: 0 }}>
                          {p.brand.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong>{p.titleFa}</strong>
                          <span className="adm-pill" style={{ fontSize: 10.5 }}>
                            {p.supplierType === 'prodseller' ? 'ProdSeller' : p.supplierType === 'vigas_api' ? 'Vigas API' : 'Manual'}
                          </span>
                          <span className="adm-pill orange" style={{ fontSize: 10.5 }}>
                            سود {p.profitMarginPct}%
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                          <code>{p.slug}</code> · {p.categorySlug} · موجودی: {p.totalStock} · تحویل: {p.deliverableTitleFa || 'آنی'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn ghost"
                        style={{ padding: '4px 9px', fontSize: 11.5 }}
                        onClick={() => loadProductIntoForm(p)}
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        style={{ padding: '4px 9px', fontSize: 11.5 }}
                        disabled={busy || data.dbUnavailable}
                        onClick={() =>
                          runAction(
                            { action: 'save_product', product: { ...p, enabled: !p.enabled } },
                            `${p.slug} ${p.enabled ? 'مخفی شد' : 'فعال شد'}`,
                          )
                        }
                      >
                        {p.enabled ? 'مخفی' : 'فعال'}
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        style={{ padding: '4px 9px', fontSize: 11.5, color: '#f87171' }}
                        disabled={busy || data.dbUnavailable}
                        onClick={() => runAction({ action: 'delete_product', slug: p.slug }, `محصول ${p.slug} حذف شد`)}
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {p.variants.map((v) => (
                      <span key={v.id} className="adm-pill" style={{ fontSize: 11 }}>
                        {v.titleFa}: خرید ${(v.costUsdMicros / 1_000_000).toFixed(2)} → فروش ${(v.priceUsdMicros / 1_000_000).toFixed(2)} ({v.resolvedIrt.toLocaleString('fa-IR')} ت) · سود {v.profitMarginPct}%
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product + Profit Margin + Image + Post-Purchase Delivery Editor */}
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>افزودن / ویرایش محصول، سود و تحویل</strong>
              <button
                type="button"
                className="btn ghost"
                style={{ padding: '4px 9px', fontSize: 11.5 }}
                onClick={() =>
                  setProdForm((prev) => ({
                    ...prev,
                    slug: '',
                    titleFa: '',
                    titleEn: '',
                    subtitleFa: '',
                    imageUrl: '',
                    supplierProductId: '',
                    variantId: '',
                  }))
                }
              >
                + محصول جدید
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="Slug (مثلاً capcut-pro)" value={prodForm.slug} onChange={(e) => setProdForm({ ...prodForm, slug: e.target.value })} />
              <select className="inp" value={prodForm.categorySlug} onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}>
                {data.categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.titleFa} ({c.slug})</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="عنوان فارسی محصول" value={prodForm.titleFa} onChange={(e) => setProdForm({ ...prodForm, titleFa: e.target.value })} />
              <input className="inp" placeholder="English Title" value={prodForm.titleEn} onChange={(e) => setProdForm({ ...prodForm, titleEn: e.target.value })} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="برند (مثلاً OpenAI)" value={prodForm.brand} onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })} />
              <input className="inp" placeholder="زیرعنوان کوتاه" value={prodForm.subtitleFa} onChange={(e) => setProdForm({ ...prodForm, subtitleFa: e.target.value })} />
            </div>

            <ImageUploadField
              label="تصویر اختصاصی محصول (آپلود یا لینک مستقیم)"
              value={prodForm.imageUrl}
              onChange={(url) => setProdForm({ ...prodForm, imageUrl: url })}
              onFlash={flash}
              disabled={busy || data.dbUnavailable}
            />

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>موتور قیمت‌گذاری و درصد سود پلن</strong>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="شناسه پلن (Variant ID)" value={prodForm.variantId} onChange={(e) => setProdForm({ ...prodForm, variantId: e.target.value })} />
              <input className="inp" placeholder="عنوان پلن (مثلاً ۱ ماهه)" value={prodForm.variantTitleFa} onChange={(e) => setProdForm({ ...prodForm, variantTitleFa: e.target.value })} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="inp"
                value={prodForm.priceMode}
                onChange={(e) => setProdForm({ ...prodForm, priceMode: e.target.value as ShopPriceMode })}
              >
                <option value="margin_auto">محاسبه خودکار از درصد سود (%)</option>
                <option value="fixed">قیمت فروش ثابت دستی ($)</option>
              </select>
              <select
                className="inp"
                value={prodForm.deliveryType}
                onChange={(e) => setProdForm({ ...prodForm, deliveryType: e.target.value as ShopDeliveryType })}
              >
                <option value="prodseller">تحویل خودکار ProdSeller</option>
                <option value="auto_stock">انبار کد خودکار ویگاس</option>
                <option value="vigas_credit">شارژ آنی Vigas API</option>
                <option value="manual">تحویل دستی توسط ادمین</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <label style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                قیمت خرید ($)
                <input className="inp" type="number" step="0.01" value={prodForm.costUsd} onChange={(e) => setProdForm({ ...prodForm, costUsd: e.target.value })} />
              </label>
              <label style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                درصد سود (%)
                <input className="inp" type="number" step="1" value={prodForm.profitMarginPct} onChange={(e) => setProdForm({ ...prodForm, profitMarginPct: e.target.value })} />
              </label>
              <label style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                {prodForm.priceMode === 'fixed' ? 'قیمت ثابت ($)' : 'موجودی انبار'}
                {prodForm.priceMode === 'fixed' ? (
                  <input className="inp" type="number" step="0.01" value={prodForm.priceUsd} onChange={(e) => setProdForm({ ...prodForm, priceUsd: e.target.value })} />
                ) : (
                  <input className="inp" type="number" value={prodForm.manualStock} onChange={(e) => setProdForm({ ...prodForm, manualStock: e.target.value })} />
                )}
              </label>
            </div>

            {/* Live Pricing Breakdown Preview */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(74, 222, 128, 0.08)',
                border: '1px solid rgba(74, 222, 128, 0.25)',
                fontSize: 12,
                lineHeight: 1.7,
              }}
            >
              💰 خرید: <b>${formCostNum.toFixed(2)}</b> ← سود <b>{formMarginNum}% (+${computedProfitUsd.toFixed(2)})</b> ← فروش نهایی:{' '}
              <b style={{ color: '#4ade80' }}>${computedSellUsd.toFixed(2)}</b> ({computedSellIrt.toLocaleString('fa-IR')} تومان)
            </div>

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>تنظیم «مشتری پس از خرید چه دریافت می‌کند؟»</strong>

            <input
              className="inp"
              placeholder="عنوان تحویلی (مثلاً: اکانت اختصاصی ایمیل + رمز + کد 2FA)"
              value={prodForm.deliverableTitleFa}
              onChange={(e) => setProdForm({ ...prodForm, deliverableTitleFa: e.target.value })}
            />
            <input
              className="inp"
              placeholder="نمونه فرمت تحویلی (مثلاً: email | password | 2FA)"
              value={prodForm.deliverableFormatSample}
              onChange={(e) => setProdForm({ ...prodForm, deliverableFormatSample: e.target.value })}
            />
            <textarea
              className="inp"
              rows={3}
              placeholder="راهنمای پس از خرید (روی صفحه محصول، صفحه تحویل و در پیام تلگرام نمایش داده می‌شود)"
              value={prodForm.postPurchaseNoteFa}
              onChange={(e) => setProdForm({ ...prodForm, postPurchaseNoteFa: e.target.value })}
            />

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input
                type="checkbox"
                checked={prodForm.requiresInput}
                onChange={(e) => setProdForm({ ...prodForm, requiresInput: e.target.checked })}
              />
              نیازمند وارد کردن ایمیل/آیدی مشتری قبل از پرداخت
            </label>
            {prodForm.requiresInput && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input className="inp" placeholder="برچسب فیلد (مثلاً ایمیل اکانت)" value={prodForm.inputLabelFa} onChange={(e) => setProdForm({ ...prodForm, inputLabelFa: e.target.value })} />
                <input className="inp" placeholder="Placeholder (you@gmail.com)" value={prodForm.inputPlaceholder} onChange={(e) => setProdForm({ ...prodForm, inputPlaceholder: e.target.value })} />
              </div>
            )}

            <button
              type="button"
              className="btn primary"
              disabled={busy || data.dbUnavailable || !prodForm.slug.trim() || !prodForm.titleFa.trim()}
              onClick={async () => {
                const ok1 = await runAction(
                  {
                    action: 'save_product',
                    product: {
                      slug: prodForm.slug,
                      categorySlug: prodForm.categorySlug,
                      section: prodForm.section,
                      brand: prodForm.brand,
                      brandColor: prodForm.brandColor,
                      imageUrl: prodForm.imageUrl,
                      supplierType: prodForm.deliveryType === 'prodseller' ? 'prodseller' : prodForm.supplierType,
                      supplierProductId: prodForm.supplierProductId,
                      profitMarginPct: Number(prodForm.profitMarginPct || 30),
                      priceMode: prodForm.priceMode,
                      deliverableTitleFa: prodForm.deliverableTitleFa,
                      deliverableTitleEn: prodForm.deliverableTitleEn || prodForm.deliverableTitleFa,
                      deliverableFormatSample: prodForm.deliverableFormatSample,
                      postPurchaseNoteFa: prodForm.postPurchaseNoteFa,
                      postPurchaseNoteEn: prodForm.postPurchaseNoteEn || prodForm.postPurchaseNoteFa,
                      titleFa: prodForm.titleFa,
                      titleEn: prodForm.titleEn || prodForm.titleFa,
                      subtitleFa: prodForm.subtitleFa,
                      subtitleEn: prodForm.subtitleEn || prodForm.subtitleFa,
                      warrantyFa: prodForm.warrantyFa,
                      warrantyEn: prodForm.warrantyEn,
                      requiresInput: prodForm.requiresInput,
                      inputLabelFa: prodForm.inputLabelFa,
                      inputLabelEn: prodForm.inputLabelEn,
                      inputPlaceholder: prodForm.inputPlaceholder,
                    },
                  },
                  `محصول ${prodForm.slug} ذخیره شد`,
                );
                const variantId = prodForm.variantId.trim() || `${prodForm.slug.trim()}-1`;
                if (ok1) {
                  await runAction(
                    {
                      action: 'save_variant',
                      variant: {
                        id: variantId,
                        productSlug: prodForm.slug,
                        titleFa: prodForm.variantTitleFa || 'پلن اصلی',
                        titleEn: prodForm.variantTitleEn || 'Standard',
                        costUsd: formCostNum,
                        profitMarginPct: formMarginNum,
                        priceMode: prodForm.priceMode,
                        priceUsd: computedSellUsd,
                        priceIrt: prodForm.priceIrt ? Number(prodForm.priceIrt) : null,
                        supplierType: prodForm.deliveryType === 'prodseller' ? 'prodseller' : prodForm.supplierType,
                        supplierProductId: prodForm.supplierProductId,
                        requiresEmailActivation: prodForm.requiresInput,
                        deliveryType: prodForm.deliveryType,
                        manualStock: Number(prodForm.manualStock || 20),
                      },
                    },
                    `پلن ${variantId} ذخیره شد`,
                  );
                }
              }}
            >
              💾 ذخیره محصول، درصد سود و تنظیمات تحویل
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 3: TASKS, REWARD BOXES (QUESTS) & COUPONS ─────────────────── */}
      {tab === 'tasks' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          {/* Tasks CRUD + Image Upload */}
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>تسک‌های کسب درآمد ({data.tasks.length})</strong>
            {data.tasks.map((t) => (
              <div key={t.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  {t.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.imageUrl} alt={t.titleFa} style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }} />
                  ) : (
                    <span style={{ width: 34, height: 34, borderRadius: 8, background: t.color || '#ff5b1f', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 11, fontWeight: 700 }}>
                      {t.kind.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 13 }}>{t.titleFa}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                      +${(t.rewardUsdMicros / 1_000_000).toFixed(2)} ({t.rewardIrt.toLocaleString('fa-IR')} ت) · {t.prizeType || 'cash'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button type="button" className="btn ghost" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => loadTaskIntoForm(t)}>
                    ویرایش
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ padding: '4px 8px', fontSize: 11, color: '#f87171' }}
                    disabled={busy || data.dbUnavailable}
                    onClick={() => runAction({ action: 'delete_task', id: t.id }, 'تسک حذف شد')}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>افزودن / ویرایش تسک با عکس اختصاصی</strong>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="شناسه تسک (مثلاً ch_vigas_2)" value={taskForm.id} onChange={(e) => setTaskForm({ ...taskForm, id: e.target.value })} />
              <select className="inp" value={taskForm.kind} onChange={(e) => setTaskForm({ ...taskForm, kind: e.target.value })}>
                <option value="channel">عضویت کانال تلگرام</option>
                <option value="group">عضویت گروه تلگرام</option>
                <option value="app">نصب اپ / ثبت‌نام ایمیلی</option>
                <option value="follow">فالو شبکه اجتماعی / لینک</option>
                <option value="invite">دعوت دوستان</option>
              </select>
            </div>
            <input className="inp" placeholder="عنوان فارسی تسک" value={taskForm.titleFa} onChange={(e) => setTaskForm({ ...taskForm, titleFa: e.target.value })} />
            <input className="inp" placeholder="عنوان انگلیسی (اختیاری)" value={taskForm.titleEn} onChange={(e) => setTaskForm({ ...taskForm, titleEn: e.target.value })} />
            <input className="inp" placeholder="توضیح کوتاه فارسی" value={taskForm.descriptionFa} onChange={(e) => setTaskForm({ ...taskForm, descriptionFa: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="آیدی / نام اپ (@VigasChannel)" value={taskForm.handle} onChange={(e) => setTaskForm({ ...taskForm, handle: e.target.value })} />
              <input className="inp" placeholder="لینک مقصد (https://...)" value={taskForm.targetUrl} onChange={(e) => setTaskForm({ ...taskForm, targetUrl: e.target.value })} />
            </div>

            <ImageUploadField
              label="عکس / آیکون اختصاصی تسک"
              value={taskForm.imageUrl}
              onChange={(url) => setTaskForm({ ...taskForm, imageUrl: url })}
              onFlash={flash}
              disabled={busy || data.dbUnavailable}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select className="inp" value={taskForm.prizeType} onChange={(e) => setTaskForm({ ...taskForm, prizeType: e.target.value as 'cash' | 'product' | 'discount' | 'none' })}>
                <option value="cash">اعتبار کیف پول</option>
                <option value="discount">کد تخفیف %</option>
                <option value="product">محصول هدیه</option>
              </select>
              <input className="inp" type="number" step="0.05" placeholder="پاداش USD" value={taskForm.rewardUsd} onChange={(e) => setTaskForm({ ...taskForm, rewardUsd: e.target.value })} />
              <input className="inp" type="number" placeholder="پاداش تومان" value={taskForm.rewardIrt} onChange={(e) => setTaskForm({ ...taskForm, rewardIrt: e.target.value })} />
            </div>

            {taskForm.prizeType === 'discount' && (
              <input className="inp" type="number" placeholder="درصد کد تخفیف (مثلاً 20)" value={taskForm.discountPercent} onChange={(e) => setTaskForm({ ...taskForm, discountPercent: e.target.value })} />
            )}
            {taskForm.prizeType === 'product' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input className="inp" placeholder="اسلاگ محصول هدیه" value={taskForm.prizeProductId} onChange={(e) => setTaskForm({ ...taskForm, prizeProductId: e.target.value })} />
                <input className="inp" placeholder="عنوان جایزه فارسی" value={taskForm.prizeLabelFa} onChange={(e) => setTaskForm({ ...taskForm, prizeLabelFa: e.target.value })} />
              </div>
            )}

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <input type="checkbox" checked={taskForm.needsEmail} onChange={(e) => setTaskForm({ ...taskForm, needsEmail: e.target.checked })} />
              دریافت ایمیل ثبت‌نام کاربر برای بررسی
            </label>

            <button
              type="button"
              className="btn primary"
              disabled={busy || data.dbUnavailable || !taskForm.id.trim() || !taskForm.titleFa.trim()}
              onClick={() => {
                const prizePayload =
                  taskForm.prizeType === 'discount'
                    ? { percent: Number(taskForm.discountPercent || 20), scopeFa: 'همه محصولات', scopeEn: 'Any product' }
                    : taskForm.prizeType === 'product'
                      ? { productId: taskForm.prizeProductId, labelFa: taskForm.prizeLabelFa, labelEn: taskForm.prizeLabelFa }
                      : null;
                void runAction(
                  {
                    action: 'save_task',
                    task: {
                      id: taskForm.id,
                      kind: taskForm.kind,
                      titleFa: taskForm.titleFa,
                      titleEn: taskForm.titleEn || taskForm.titleFa,
                      descriptionFa: taskForm.descriptionFa,
                      descriptionEn: taskForm.descriptionEn || taskForm.descriptionFa,
                      handle: taskForm.handle,
                      targetUrl: taskForm.targetUrl,
                      imageUrl: taskForm.imageUrl,
                      color: taskForm.color,
                      needsEmail: taskForm.needsEmail,
                      instant: taskForm.instant,
                      prizeType: taskForm.prizeType,
                      prizePayload,
                      rewardIrt: Number(taskForm.rewardIrt || 0),
                      rewardUsd: Number(taskForm.rewardUsd || 0),
                      repeatableDaily: taskForm.repeatableDaily,
                    },
                  },
                  `تسک ${taskForm.id} ذخیره شد`,
                );
              }}
            >
              💾 ذخیره تسک
            </button>
          </div>

          {/* Reward Boxes (Quests) Full CRUD + Cover Image */}
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>باکس‌های جایزه / Quests ({(data.quests ?? []).length})</strong>
            {(data.quests ?? []).map((q) => (
              <div key={q.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {q.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={q.imageUrl} alt={q.title.fa} style={{ width: 40, height: 34, borderRadius: 8, objectFit: 'cover' }} />
                  )}
                  <div>
                    <strong style={{ fontSize: 13 }}>{q.title.fa}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                      ${q.valueUsd} · {q.tasks.length} زیرتسک · {q.enabled ? 'فعال' : 'غیرفعال'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    disabled={busy || data.dbUnavailable}
                    onClick={() => runAction({ action: 'toggle_quest', id: q.id, enabled: !q.enabled }, `وضعیت باکس ${q.id} تغییر کرد`)}
                  >
                    {q.enabled ? 'غیرفعال' : 'فعال'}
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ padding: '4px 8px', fontSize: 11, color: '#f87171' }}
                    disabled={busy || data.dbUnavailable}
                    onClick={() => runAction({ action: 'delete_quest', id: q.id }, `باکس ${q.id} حذف شد`)}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong style={{ fontSize: 13 }}>ساخت باکس جایزه جدید با عکس کاور</strong>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="inp" placeholder="شناسه باکس (box-vip)" value={questForm.id} onChange={(e) => setQuestForm({ ...questForm, id: e.target.value })} />
              <input className="inp" type="number" placeholder="ارزش جایزه ($)" value={questForm.valueUsd} onChange={(e) => setQuestForm({ ...questForm, valueUsd: e.target.value })} />
            </div>
            <input className="inp" placeholder="عنوان باکس فارسی (مثلاً باکس CapCut)" value={questForm.titleFa} onChange={(e) => setQuestForm({ ...questForm, titleFa: e.target.value })} />
            <input className="inp" placeholder="توضیح کوتاه باکس" value={questForm.descFa} onChange={(e) => setQuestForm({ ...questForm, descFa: e.target.value })} />
            <ImageUploadField
              label="تصویر کاور باکس (اختیاری)"
              value={questForm.imageUrl}
              onChange={(url) => setQuestForm({ ...questForm, imageUrl: url })}
              onFlash={flash}
              disabled={busy || data.dbUnavailable}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select className="inp" value={questForm.prizeType} onChange={(e) => setQuestForm({ ...questForm, prizeType: e.target.value as 'cash' | 'discount' | 'product' })}>
                <option value="discount">کد تخفیف %</option>
                <option value="product">محصول هدیه</option>
                <option value="cash">اعتبار نقدی</option>
              </select>
              <input className="inp" placeholder="زیرتسک اول (@channel)" value={questForm.subTaskHandle} onChange={(e) => setQuestForm({ ...questForm, subTaskHandle: e.target.value })} />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || data.dbUnavailable || !questForm.id.trim() || !questForm.titleFa.trim()}
              onClick={() => {
                const prize: ShopPrizeSpec =
                  questForm.prizeType === 'discount'
                    ? { type: 'discount', percent: Number(questForm.discountPercent || 30), scope: { fa: 'همه محصولات', en: 'Any product' } }
                    : questForm.prizeType === 'product'
                      ? { type: 'product', productId: questForm.productId, label: { fa: questForm.prizeLabelFa, en: questForm.prizeLabelFa } }
                      : { type: 'cash' };
                const tasks: ShopFigmaTaskDef[] = [
                  {
                    id: `${questForm.id}-t1`,
                    kind: questForm.subTaskKind,
                    title: { fa: questForm.subTaskTitleFa, en: questForm.subTaskTitleFa },
                    desc: { fa: '', en: '' },
                    handle: questForm.subTaskHandle,
                    rewardUsd: 0,
                    prize: { type: 'none' },
                    color: '#2aabee',
                  },
                ];
                void runAction(
                  {
                    action: 'save_quest',
                    quest: {
                      id: questForm.id,
                      titleFa: questForm.titleFa,
                      titleEn: questForm.titleEn || questForm.titleFa,
                      descFa: questForm.descFa,
                      descEn: questForm.descEn || questForm.descFa,
                      imageUrl: questForm.imageUrl,
                      theme: questForm.theme,
                      endsFa: questForm.endsFa,
                      endsEn: questForm.endsEn,
                      tagFa: questForm.tagFa,
                      valueUsd: Number(questForm.valueUsd || 10),
                      prize,
                      tasks,
                      enabled: true,
                    },
                  },
                  `باکس جایزه ${questForm.id} ذخیره شد`,
                );
              }}
            >
              🎁 ذخیره باکس جایزه
            </button>
          </div>

          {/* Review Queue + Promo Coupons + Gift Codes */}
          <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>صف تایید تسک‌های ایمیلی ({(data.taskSubmissions ?? []).filter((s) => s.status === 'review').length})</strong>
            {(data.taskSubmissions ?? []).length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--vg-muted)' }}>درخواستی ثبت نشده است.</div>
            ) : (
              (data.taskSubmissions ?? []).slice(0, 15).map((s) => (
                <div key={s.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 9, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 12.5 }}>{s.taskTitleFa}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--vg-muted)' }}>
                      {s.userDisplay} · {s.submittedEmail || 'Bot'} · <b>{s.status}</b>
                    </div>
                  </div>
                  {s.status === 'review' && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button type="button" className="btn primary" style={{ padding: '4px 8px', fontSize: 11 }} disabled={busy} onClick={() => runAction({ action: 'review_task_submission', submissionId: s.id, decision: 'approve' }, 'تایید و پاداش واریز شد')}>
                        تایید
                      </button>
                      <button type="button" className="btn ghost" style={{ padding: '4px 8px', fontSize: 11 }} disabled={busy} onClick={() => runAction({ action: 'review_task_submission', submissionId: s.id, decision: 'reject' }, 'رد شد')}>
                        رد
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong>کدهای تخفیف ({data.coupons.length})</strong>
            {data.coupons.map((c) => (
              <div key={c.code} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <span><code>{c.code}</code> — {c.percentOff}% ({c.usedCount}/{c.maxUses ?? '∞'})</span>
                <button type="button" className="btn ghost" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => runAction({ action: 'delete_coupon', code: c.code }, 'کد تخفیف حذف شد')}>
                  حذف
                </button>
              </div>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.8fr', gap: 6 }}>
              <input className="inp" placeholder="CODE" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
              <input className="inp" type="number" placeholder="%" value={couponForm.percentOff} onChange={(e) => setCouponForm({ ...couponForm, percentOff: e.target.value })} />
              <button type="button" className="btn primary" disabled={busy || data.dbUnavailable} onClick={() => runAction({ action: 'save_coupon', coupon: { code: couponForm.code, kind: 'percent', percentOff: Number(couponForm.percentOff || 10), maxUses: Number(couponForm.maxUses || 0) || null } }, 'کد تخفیف ذخیره شد')}>
                ثبت
              </button>
            </div>

            <hr style={{ borderColor: 'var(--vg-line)', width: '100%' }} />
            <strong>کدهای هدیه کیف پول ({(data.giftCodes ?? []).length})</strong>
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.8fr', gap: 6 }}>
              <input className="inp" placeholder="VIGAS10" value={giftForm.code} onChange={(e) => setGiftForm({ ...giftForm, code: e.target.value })} />
              <input className="inp" type="number" step="0.5" placeholder="$" value={giftForm.amountUsd} onChange={(e) => setGiftForm({ ...giftForm, amountUsd: e.target.value })} />
              <button type="button" className="btn primary" disabled={busy || data.dbUnavailable || !giftForm.code.trim()} onClick={() => runAction({ action: 'save_gift_code', code: giftForm.code, amountUsd: Number(giftForm.amountUsd || 5), maxUses: Number(giftForm.maxUses || 0) || null }, 'کد هدیه ذخیره شد')}>
                ثبت
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 4: ORDERS & AUTOMATED SUPPLIER DELIVERY ───────────────────── */}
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
            <div style={{ padding: 24, color: 'var(--vg-muted)', textAlign: 'center' }}>سفارشی در این فیلتر وجود ندارد.</div>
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
                    {ord.supplierType === 'prodseller' && (
                      <span className="adm-pill" style={{ color: '#60a5fa' }}>
                        ProdSeller {ord.supplierOrderId ? `#${ord.supplierOrderId.slice(-6)}` : ''} ({ord.supplierStatus || 'pending'})
                      </span>
                    )}
                    <span style={{ fontSize: 12, color: 'var(--vg-muted)' }}>
                      {ord.userDisplay || ord.userId} {ord.tgId ? `(TG:${ord.tgId})` : ''}
                    </span>
                  </div>
                  <strong>
                    {ord.currency === 'irt'
                      ? `${ord.payableIrt.toLocaleString('fa-IR')} تومان`
                      : `$${(ord.payableUsdMicros / 1_000_000).toFixed(2)}`}
                  </strong>
                </div>

                <div style={{ fontWeight: 700 }}>
                  {ord.titleFa} {ord.qty > 1 ? `×${ord.qty}` : ''}
                </div>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--vg-muted)' }}>
                  {ord.customerInput && <span>ایمیل/ورودی مشتری: <strong style={{ color: 'var(--vg-ink)' }}>{ord.customerInput}</strong></span>}
                  {ord.paymentRef && <span>رسید: <code>{ord.paymentRef}</code></span>}
                  {ord.cardLast4 && <span>۴ رقم کارت: <code>{ord.cardLast4}</code></span>}
                </div>

                {ord.supplierError && (
                  <div style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5', fontSize: 12 }}>
                    ⚠️ {ord.supplierError}
                  </div>
                )}

                {ord.deliveryPayload && (
                  <pre style={{ margin: 0, padding: 10, borderRadius: 10, background: 'rgba(34,197,94,0.08)', fontSize: 12, whiteSpace: 'pre-wrap' }}>
                    {ord.deliveryPayload}
                  </pre>
                )}

                {ord.status !== 'delivered' && ord.status !== 'rejected' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      className="inp"
                      style={{ flex: 1, minWidth: 220 }}
                      placeholder="اطلاعات تحویل دستی (یا خالی بگذارید تا از ProdSeller/انبار خودکار تحویل شود)"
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
                          `سفارش ${ord.id} تایید و پردازش شد`,
                        )
                      }
                    >
                      ✅ تایید و تحویل
                    </button>
                    {ord.supplierType === 'prodseller' && (
                      <>
                        <button
                          type="button"
                          className="btn ghost"
                          disabled={busy}
                          onClick={() => runAction({ action: 'prodseller_retry_order', orderId: ord.id }, `تلاش مجدد ProdSeller برای ${ord.id}`)}
                        >
                          🔁 تلاش مجدد ProdSeller
                        </button>
                        {ord.supplierOrderId && (
                          <button
                            type="button"
                            className="btn ghost"
                            disabled={busy}
                            onClick={() => runAction({ action: 'prodseller_poll_order', orderId: ord.id }, `استعلام فعال‌سازی ${ord.id}`)}
                          >
                            🔄 استعلام فعال‌سازی
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      className="btn ghost"
                      disabled={busy}
                      onClick={() => runAction({ action: 'reject_order', orderId: ord.id }, `سفارش ${ord.id} رد و مبلغ بازگردانده شد`)}
                    >
                      ❌ رد
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ── TAB 5: ENCRYPTED AUTO-STOCK POOL ──────────────────────────────── */}
      {tab === 'stock' && (
        <div className="adm-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 680 }}>
          <strong style={{ fontSize: 16 }}>انبار کد خودکار رمزنگاری‌شده (AES-256-GCM)</strong>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--vg-muted)' }}>
            هر خط یک کد لایسنس یا اطلاعات اکانت وارد کنید تا هنگام پرداخت مشتری به‌صورت آنی و خودکار تحویل داده شود.
          </p>
          <select className="inp" value={stockVariantId} onChange={(e) => setStockVariantId(e.target.value)}>
            {allVariants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.productTitle} — {v.titleFa} (موجودی: {v.availableStock})
              </option>
            ))}
          </select>
          <textarea
            className="inp"
            rows={7}
            placeholder="email1@domain.com | pass123&#10;CODE-1111-2222"
            value={stockLines}
            onChange={(e) => setStockLines(e.target.value)}
          />
          <button
            type="button"
            className="btn primary"
            disabled={busy || data.dbUnavailable || !stockVariantId || !stockLines.trim()}
            onClick={async () => {
              const ok = await runAction({ action: 'add_stock', variantId: stockVariantId, rawLines: stockLines }, 'کدها رمزنگاری و به انبار اضافه شدند');
              if (ok) setStockLines('');
            }}
          >
            🔐 رمزنگاری و ذخیره در انبار
          </button>
        </div>
      )}

      {/* ── TAB 6: USERS & WALLETS ────────────────────────────────────────── */}
      {tab === 'users' && (
        <div className="adm-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong>کاربران و مدیریت کیف پول ({data.users.length})</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <select className="inp" value={walletDraft.userId} onChange={(e) => setWalletDraft({ ...walletDraft, userId: e.target.value })}>
              <option value="">انتخاب کاربر…</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} ({u.tgUsername ? `@${u.tgUsername}` : u.id})
                </option>
              ))}
            </select>
            <select className="inp" value={walletDraft.currency} onChange={(e) => setWalletDraft({ ...walletDraft, currency: e.target.value as 'irt' | 'usd' })}>
              <option value="irt">تومان (IRT)</option>
              <option value="usd">دلار (USD)</option>
            </select>
            <select className="inp" value={walletDraft.bucket} onChange={(e) => setWalletDraft({ ...walletDraft, bucket: e.target.value as 'cash' | 'bonus' })}>
              <option value="cash">موجودی نقدی</option>
              <option value="bonus">موجودی هدیه/تسک</option>
            </select>
            <input className="inp" type="number" placeholder="مقدار (+/-)" value={walletDraft.delta} onChange={(e) => setWalletDraft({ ...walletDraft, delta: e.target.value })} />
            <button
              type="button"
              className="btn primary"
              disabled={busy || data.dbUnavailable || !walletDraft.userId}
              onClick={() => runAction({ action: 'adjust_wallet', ...walletDraft, delta: Number(walletDraft.delta) }, 'موجودی کیف پول کاربر اصلاح شد')}
            >
              اعمال تغییر
            </button>
          </div>

          {data.users.map((u) => (
            <div key={u.id} style={{ border: '1px solid var(--vg-line)', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
              <div>
                <strong>{u.firstName}</strong> {u.tgUsername ? `@${u.tgUsername}` : ''} · <code>{u.edition.toUpperCase()}</code> · دعوت: {u.referralCount}
              </div>
              <div>
                تومان: <strong>{u.wallet.cashIrt.toLocaleString('fa-IR')}</strong> · دلار: <strong>${(u.wallet.cashUsdMicros / 1_000_000).toFixed(2)}</strong>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── TAB 7: SETTINGS, PRODSELLER API KEY & BOT WEBHOOK ─────────────── */}
      {tab === 'settings' && (
        <div className="adm-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 820 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <strong style={{ fontSize: 16 }}>تنظیمات فروشگاه، کلید ProdSeller، کارت بانکی و ربات تلگرام</strong>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => runAction({ action: 'register_webhook' }, 'وبهوک ربات تلگرام روی /api/telegram/shop-webhook ثبت شد')}
            >
              🤖 ثبت وبهوک ربات تلگرام
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
            <span className="adm-pill">ProdSeller API: {data.prodseller?.connected ? '✅ متصل' : data.prodseller?.configured ? '⚠️ خطا' : '❌ تنظیم نشده'}</span>
            <span className="adm-pill">ربات @vigasai: {data.capabilities.botConfigured ? '✅ فعال' : '⚠️ ناقص'}</span>
            <span className="adm-pill">AvexPay: {data.capabilities.avexpay ? '✅ متصل' : 'اختیاری'}</span>
            <span className="adm-pill">OxaPay: {data.capabilities.oxapay ? '✅ فعال' : 'اختیاری'}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              ProdSeller API Key (AES-256 Encrypted)
              <input
                className="inp"
                type="password"
                placeholder={settingsForm.hasProdSellerKey ? '•••••••• (متصل)' : 'psk_...'}
                value={prodsellerKeyInput}
                onChange={(e) => setProdsellerKeyInput(e.target.value)}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              درصد سود پیش‌فرض فروشگاه (%)
              <input
                className="inp"
                type="number"
                value={settingsForm.defaultProfitMarginPct}
                onChange={(e) => setSettingsForm({ ...settingsForm, defaultProfitMarginPct: Number(e.target.value) })}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              حد هشدار کمبود موجودی ProdSeller ($)
              <input
                className="inp"
                type="number"
                value={settingsForm.lowBalanceAlertUsd}
                onChange={(e) => setSettingsForm({ ...settingsForm, lowBalanceAlertUsd: Number(e.target.value) })}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              نرخ تبدیل دلار به تومان
              <input className="inp" type="number" value={settingsForm.usdToIrtRate} onChange={(e) => setSettingsForm({ ...settingsForm, usdToIrtRate: Number(e.target.value) })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              آیدی ربات تلگرام (بدون @)
              <input className="inp" value={settingsForm.botUsername} onChange={(e) => setSettingsForm({ ...settingsForm, botUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              آیدی پشتیبانی (بدون @)
              <input className="inp" value={settingsForm.supportUsername} onChange={(e) => setSettingsForm({ ...settingsForm, supportUsername: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              شماره کارت مقصد (کارت به کارت)
              <input className="inp" value={settingsForm.cardNumber} onChange={(e) => setSettingsForm({ ...settingsForm, cardNumber: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              نام صاحب کارت
              <input className="inp" value={settingsForm.cardHolder} onChange={(e) => setSettingsForm({ ...settingsForm, cardHolder: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              آدرس USDT TRC20
              <input className="inp" value={settingsForm.usdtTrc20Address} onChange={(e) => setSettingsForm({ ...settingsForm, usdtTrc20Address: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              آدرس TON
              <input className="inp" value={settingsForm.tonAddress} onChange={(e) => setSettingsForm({ ...settingsForm, tonAddress: e.target.value })} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              OxaPay Merchant Key (اختیاری)
              <input
                className="inp"
                type="password"
                placeholder={settingsForm.hasOxapayKey ? '•••••••• (ذخیره شده)' : 'OxaPay Key'}
                value={oxapayKeyInput}
                onChange={(e) => setOxapayKeyInput(e.target.value)}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
              کد تخفیف بنر
              <input className="inp" value={settingsForm.promoCode} onChange={(e) => setSettingsForm({ ...settingsForm, promoCode: e.target.value })} />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={settingsForm.requireJoinTg}
                onChange={(e) => setSettingsForm({ ...settingsForm, requireJoinTg: e.target.checked })}
              />
              اجبار عضویت کانال و گروه در مینی‌اپ تلگرام
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={settingsForm.requireJoinWeb}
                onChange={(e) => setSettingsForm({ ...settingsForm, requireJoinWeb: e.target.checked })}
              />
              اجبار عضویت در نسخه وب
            </label>
          </div>

          <button
            type="button"
            className="btn primary"
            disabled={busy || data.dbUnavailable}
            onClick={() =>
              runAction(
                {
                  action: 'save_settings',
                  settings: {
                    ...settingsForm,
                    ...(oxapayKeyInput.trim() ? { oxapayMerchantKey: oxapayKeyInput.trim() } : {}),
                    ...(prodsellerKeyInput.trim() ? { prodsellerApiKey: prodsellerKeyInput.trim() } : {}),
                  },
                },
                'تنظیمات فروشگاه ذخیره شد',
              )
            }
          >
            💾 ذخیره تمام تنظیمات فروشگاه
          </button>
        </div>
      )}
    </div>
  );
}
