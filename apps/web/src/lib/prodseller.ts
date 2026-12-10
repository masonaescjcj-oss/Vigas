import {
  computeMarginPriceUsdMicros,
  getDecryptedProdSellerKey,
  getPreviewShopCatalog,
  getShopCatalog,
  getShopSettings,
  getShopVariantSupplierInfo,
  resolveVariantIrt,
  resolveVariantStars,
  setShopOrderSupplierResult,
  SHOP_DEFAULT_SETTINGS,
  SHOP_SEED_CATEGORIES,
  type Db,
  type ShopCatalogData,
  type ShopCoverTheme,
  type ShopOrderView,
  type ShopProductView,
  type ShopSection,
  type ShopSettingsData,
  type ShopVariantView,
} from '@vigas/db';

const PRODSELLER_BASE_URL = 'https://prodseller.com/v1';

export interface ProdSellerBalance {
  telegramId: number;
  username: string;
  balance: number;
  membership: string;
}

export interface ProdSellerProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  publicPrice: number;
  finalPrice: number;
  imageUrl: string;
  delivery: { type: string };
  sold: number;
  inStock: boolean;
  stock?: number | null;
  requiresSupplierActivation: boolean;
  requiresEmailActivation: boolean;
  activationPrompt: string;
}

export interface ProdSellerOrderResponse {
  orderId: string;
  status: string;
  product: { id: string; name: string };
  quantity: number;
  amount: number;
  membershipDiscount?: number;
  bulkDiscount?: number;
  discountAmount?: number;
  deliveredKey?: string;
  deliveredKeys?: string[];
  activationInstructions?: string;
  activation?: { emails?: string[]; eta?: string };
  createdAt?: string;
}

export class ProdSellerApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ProdSellerApiError';
    this.status = status;
  }
}

async function psFetch<T>(
  apiKey: string,
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; idempotencyKey?: string; timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), init.timeoutMs ?? 15_000);
  try {
    const headers: Record<string, string> = {
      'X-API-Key': apiKey,
      Accept: 'application/json',
    };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey.slice(0, 100);

    const res = await fetch(`${PRODSELLER_BASE_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      cache: 'no-store',
      signal: controller.signal,
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = { error: text.slice(0, 200) };
    }
    if (!res.ok) {
      throw new ProdSellerApiError(res.status, String(json.error || `ProdSeller HTTP ${res.status}`));
    }
    return json as T;
  } finally {
    clearTimeout(timeout);
  }
}

// ── In-memory short TTL cache for live ProdSeller catalog ───────────────────

interface CachedCatalog {
  keyHash: string;
  fetchedAt: number;
  products: ProdSellerProduct[];
}

const CATALOG_CACHE_TTL_MS = 60_000;
let cachedProducts: CachedCatalog | null = null;

function keyFingerprint(apiKey: string): string {
  return `${apiKey.slice(0, 6)}:${apiKey.slice(-4)}:${apiKey.length}`;
}

export async function resolveProdSellerApiKey(db?: Db | null): Promise<string | null> {
  return getDecryptedProdSellerKey(db);
}

export async function fetchProdSellerBalance(apiKey: string): Promise<ProdSellerBalance> {
  return psFetch<ProdSellerBalance>(apiKey, '/balance');
}

export async function fetchProdSellerProducts(
  apiKey: string,
  opts: { skipCache?: boolean } = {},
): Promise<ProdSellerProduct[]> {
  const fp = keyFingerprint(apiKey);
  if (!opts.skipCache && cachedProducts && cachedProducts.keyHash === fp && Date.now() - cachedProducts.fetchedAt < CATALOG_CACHE_TTL_MS) {
    return cachedProducts.products;
  }
  const data = await psFetch<{ products?: ProdSellerProduct[] }>(apiKey, '/products');
  const list = Array.isArray(data.products) ? data.products : [];
  cachedProducts = { keyHash: fp, fetchedAt: Date.now(), products: list };
  return list;
}

export async function fetchProdSellerProduct(apiKey: string, productId: string): Promise<ProdSellerProduct> {
  return psFetch<ProdSellerProduct>(apiKey, `/products/${encodeURIComponent(productId)}`);
}

export async function createProdSellerOrder(
  apiKey: string,
  input: {
    productId: string;
    quantity: number;
    email?: string;
    emails?: string[];
    idempotencyKey: string;
  },
): Promise<ProdSellerOrderResponse> {
  const payload: Record<string, unknown> = {
    productId: input.productId,
    quantity: Math.max(1, Math.floor(input.quantity)),
  };
  if (input.emails && input.emails.length > 0) {
    payload.emails = input.emails;
  } else if (input.email) {
    payload.email = input.email;
  }
  return psFetch<ProdSellerOrderResponse>(apiKey, '/orders', {
    method: 'POST',
    body: payload,
    idempotencyKey: input.idempotencyKey,
    timeoutMs: 25_000,
  });
}

export async function fetchProdSellerOrder(apiKey: string, supplierOrderId: string): Promise<ProdSellerOrderResponse> {
  return psFetch<ProdSellerOrderResponse>(apiKey, `/orders/${encodeURIComponent(supplierOrderId)}`);
}

export async function listProdSellerOrders(
  apiKey: string,
  opts: { page?: number; limit?: number; status?: string } = {},
): Promise<{
  orders: ProdSellerOrderResponse[];
  pagination: { page: number; limit: number; total: number; pages: number };
}> {
  const params = new URLSearchParams();
  if (opts.page) params.set('page', String(opts.page));
  if (opts.limit) params.set('limit', String(opts.limit));
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString();
  return psFetch(apiKey, `/orders${qs ? `?${qs}` : ''}`);
}

// ── Smart ProdSeller -> Vigas Shop Catalog Mapper ───────────────────────────

export function makeProdSellerSlug(name: string, id: string): string {
  const base = name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\$/g, 'usd-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  const suffix = id.slice(-4).toLowerCase();
  return base ? `${base}-${suffix}` : `ps-${id.slice(-8).toLowerCase()}`;
}

function classifyProdSellerItem(item: ProdSellerProduct): {
  categorySlug: 'ai' | 'api' | 'sub' | 'gift';
  section: ShopSection;
  brand: string;
  brandColor: string;
  coverTheme: ShopCoverTheme;
} {
  const n = item.name.toLowerCase();

  // API keys & developer credits
  if (
    /\bapi\b/.test(n) ||
    n.includes('proxy') ||
    n.includes('codex') ||
    n.includes('kimi') ||
    n.includes('deepseek')
  ) {
    const brand = n.includes('claude')
      ? 'Claude API'
      : n.includes('codex')
        ? 'OpenAI Codex'
        : n.includes('elevenlabs')
          ? 'ElevenLabs API'
          : n.includes('kimi') || n.includes('deepseek')
            ? 'Kimi & DeepSeek'
            : 'Proxy API';
    return { categorySlug: 'api', section: 'api', brand, brandColor: '#ff5b1f', coverTheme: 'dark' };
  }

  // AI tools & subscriptions
  if (
    n.includes('chatgpt') ||
    n.includes('eleven') ||
    n.includes('grammarly') ||
    n.includes('framer') ||
    n.includes('replit') ||
    n.includes('muse') ||
    n.includes('notion') ||
    n.includes('render') ||
    n.includes('claude') ||
    n.includes('gemini') ||
    n.includes('cursor') ||
    n.includes('perplexity') ||
    n.includes('midjourney')
  ) {
    const brand = n.includes('chatgpt')
      ? 'OpenAI'
      : n.includes('eleven')
        ? 'ElevenLabs'
        : n.includes('grammarly')
          ? 'Grammarly'
          : n.includes('framer')
            ? 'Framer AI'
            : n.includes('replit')
              ? 'Replit'
              : n.includes('muse')
                ? 'Muse AI'
                : n.includes('notion')
                  ? 'Notion'
                  : n.includes('render')
                    ? 'Render'
                    : 'AI Tool';
    const color = n.includes('chatgpt')
      ? '#10a37f'
      : n.includes('grammarly')
        ? '#15c39a'
        : n.includes('framer')
          ? '#0099ff'
          : n.includes('replit')
            ? '#f26207'
            : '#7c5cff';
    return { categorySlug: 'ai', section: 'services', brand, brandColor: color, coverTheme: 'dark' };
  }

  // VPNs, emails, ready accounts & keys
  if (
    n.includes('vpn') ||
    n.includes('v2ray') ||
    n.includes('gmail') ||
    n.includes('outlook') ||
    n.includes('hotmail') ||
    n.includes('amazon account') ||
    n.includes('[key]')
  ) {
    const brand = n.includes('expressvpn')
      ? 'ExpressVPN'
      : n.includes('proton')
        ? 'Proton VPN'
        : n.includes('surfshark')
          ? 'Surfshark'
          : n.includes('nord')
            ? 'NordVPN'
            : n.includes('hma')
              ? 'HMA VPN'
              : n.includes('v2ray')
                ? 'V2Ray'
                : n.includes('gmail')
                  ? 'Google'
                  : n.includes('outlook') || n.includes('hotmail')
                    ? 'Microsoft'
                    : 'Digital Key';
    const color = n.includes('proton')
      ? '#6d4aff'
      : n.includes('surfshark')
        ? '#178a9c'
        : n.includes('express')
          ? '#da3940'
          : n.includes('nord')
            ? '#4687ff'
            : '#34a853';
    return { categorySlug: 'gift', section: 'services', brand, brandColor: color, coverTheme: 'dark' };
  }

  // Creative, streaming & productivity subscriptions
  const brand = n.includes('capcut')
    ? 'CapCut'
    : n.includes('canva')
      ? 'Canva'
      : n.includes('spotify')
        ? 'Spotify'
        : n.includes('office') || n.includes('ms365')
          ? 'Microsoft 365'
          : n.includes('prime')
            ? 'Amazon Prime'
            : n.includes('adobe')
              ? 'Adobe'
              : n.includes('autodesk')
                ? 'Autodesk'
                : n.includes('jetbrains')
                  ? 'JetBrains'
                  : n.includes('figma')
                    ? 'Figma'
                    : n.includes('zoom')
                      ? 'Zoom'
                      : n.includes('shahid')
                        ? 'Shahid VIP'
                        : n.includes('miro')
                          ? 'Miro'
                          : n.includes('edx')
                            ? 'edX'
                            : n.includes('scribd')
                              ? 'Scribd'
                              : n.includes('ilovepdf')
                                ? 'iLovePDF'
                                : n.includes('pdf2go')
                                  ? 'PDF2Go'
                                  : n.includes('alight')
                                    ? 'Alight Motion'
                                    : item.name.trim().split(/\s+/)[0] || 'Vigas';
  const color = n.includes('spotify')
    ? '#1ed760'
    : n.includes('canva')
      ? '#00c4cc'
      : n.includes('capcut')
        ? '#111111'
        : n.includes('adobe')
          ? '#ff0000'
          : n.includes('prime')
            ? '#00a8e1'
            : '#ff5b1f';
  return { categorySlug: 'sub', section: 'services', brand, brandColor: color, coverTheme: 'dark' };
}

function parseDeliverableInfo(item: ProdSellerProduct): {
  formatSample: string;
  deliverableTitleFa: string;
  deliverableTitleEn: string;
  warrantyFa: string;
  warrantyEn: string;
  durationFa: string;
  durationEn: string;
  featuresFa: string[];
  featuresEn: string[];
  postNoteFa: string;
  postNoteEn: string;
} {
  const name = item.name.trim();
  const desc = (item.description || '').trim();
  const combined = `${name}\n${desc}`;
  const lower = combined.toLowerCase();

  // Extract explicit `format : ...` line from ProdSeller description
  const formatMatch = desc.match(/format\s*[:\-]\s*([^\n\r•]+)/i);
  let formatSample = formatMatch ? formatMatch[1]!.trim().slice(0, 90) : '';

  // Duration detection
  let durationFa = 'اشتراک کامل';
  let durationEn = 'Full Plan';
  if (/lifetime/i.test(name)) {
    durationFa = 'مادام‌العمر';
    durationEn = 'Lifetime';
  } else if (/2\s*(yrs?|years?)/i.test(name)) {
    durationFa = '۲ ساله';
    durationEn = '2 Years';
  } else if (/(12\s*m|1\s*yr|1\s*year|12\s*months?)/i.test(name)) {
    durationFa = '۱۲ ماهه';
    durationEn = '1 Year';
  } else if (/7\s*m/i.test(name)) {
    durationFa = '۷ ماهه';
    durationEn = '7 Months';
  } else if (/6\s*m/i.test(name)) {
    durationFa = '۶ ماهه';
    durationEn = '6 Months';
  } else if (/3\s*m/i.test(name)) {
    durationFa = '۳ ماهه';
    durationEn = '3 Months';
  } else if (/2\s*m/i.test(name)) {
    durationFa = '۲ ماهه';
    durationEn = '2 Months';
  } else if (/(1\s*m|30\s*d|30\s*days?)/i.test(name)) {
    durationFa = '۱ ماهه';
    durationEn = '1 Month';
  } else if (/7\s*d/i.test(name)) {
    durationFa = '۷ روزه';
    durationEn = '7 Days';
  } else if (/6\s*d/i.test(name)) {
    durationFa = '۶ روزه';
    durationEn = '6 Days';
  } else if (/3\s*d/i.test(name)) {
    durationFa = '۳ روزه';
    durationEn = '3 Days';
  } else if (/2\s*d/i.test(name)) {
    durationFa = '۲ روزه';
    durationEn = '2 Days';
  } else if (/1\s*d/i.test(name)) {
    durationFa = '۱ روزه';
    durationEn = '1 Day';
  }

  // Warranty detection
  let warrantyFa = 'گارانتی تحویل و ورود';
  let warrantyEn = 'Delivery & login warranty';
  if (/\bfw\b|full\s*warranty/i.test(combined)) {
    warrantyFa = 'گارانتی کامل دوره';
    warrantyEn = 'Full period warranty';
  } else if (/2\s*months?\s*warranty|warranty\s*:\s*2\s*month/i.test(combined)) {
    warrantyFa = 'گارانتی ۲ ماهه';
    warrantyEn = '2-month warranty';
  } else if (/24\s*hours?\s*war/i.test(combined)) {
    warrantyFa = 'گارانتی ۲۴ ساعته';
    warrantyEn = '24h warranty';
  } else if (/login\s*warranty/i.test(combined)) {
    warrantyFa = 'گارانتی ورود اول';
    warrantyEn = 'Login warranty';
  }

  // Deliverable type detection
  let deliverableTitleFa = 'اکانت اختصاصی آماده تحویل آنی (ایمیل و رمز عبور)';
  let deliverableTitleEn = 'Ready private account credentials (instant delivery)';

  if (item.requiresEmailActivation) {
    deliverableTitleFa = 'فعال‌سازی رسمی مستقیم روی ایمیل شخصی شما';
    deliverableTitleEn = 'Official activation directly on your personal email';
    if (!formatSample) formatSample = 'دعوت‌نامه / فعال‌سازی روی ایمیل واردشده شما';
  } else if (/\bapi\b|token/i.test(name)) {
    deliverableTitleFa = 'کلید اختصاصی API / کد اعتبار با تحویل آنی';
    deliverableTitleEn = 'Dedicated API key / credit token (instant delivery)';
    if (!formatSample) formatSample = 'API Key + Base URL / Endpoint';
  } else if (/cdk|promo|key|link/i.test(name)) {
    deliverableTitleFa = 'کد لایسنس / پروموکد اورجینال قابل فعال‌سازی آنی';
    deliverableTitleEn = 'Original license / promo activation code (instant)';
    if (!formatSample) formatSample = 'XXXX-XXXX-XXXX-XXXX';
  } else if (/v2ray|proxy/i.test(name)) {
    deliverableTitleFa = 'کانفیگ اختصاصی اتصال فوری + اطلاعات پنل';
    deliverableTitleEn = 'Dedicated connection config & credentials (instant)';
    if (!formatSample) formatSample = 'vless://... / host:port:user:pass';
  } else if (!formatSample) {
    formatSample = lower.includes('2fa') ? 'email | password | 2FA' : 'email | password';
  }

  const cleanNoteEn = desc
    ? desc.replace(/\s+/g, ' ').trim().slice(0, 420)
    : item.activationPrompt || `${deliverableTitleEn}. Delivered automatically right after payment.`;

  const postNoteFa = item.requiresEmailActivation
    ? `پس از ثبت و تایید پرداخت، فعال‌سازی روی ایمیل شخصی شما انجام می‌شود و اعلان تکمیل همراه با جزئیات در بخش «سفارش‌ها» و ربات تلگرام ارسال می‌گردد.${item.activationPrompt ? ` (${item.activationPrompt})` : ''}`
    : `بلافاصله پس از تکمیل پرداخت، اطلاعات تحویل (${formatSample}) روی صفحه، در تب «سفارش‌ها» و به‌صورت خودکار در پیام ربات تلگرام برای شما ارسال می‌شود.`;

  const featuresFa: string[] = [
    item.requiresEmailActivation ? 'فعال‌سازی مستقیم روی ایمیل شخصی شما' : 'تحویل ۱۰۰٪ خودکار و آنی بلافاصله پس از پرداخت',
    `مدت / نوع پلن: ${durationFa}`,
    warrantyFa,
    'ارسال خودکار جزئیات در پنل سفارش‌ها و ربات تلگرام',
  ];

  const featuresEn: string[] = [
    item.requiresEmailActivation ? 'Activated directly on your own email address' : '100% automated instant delivery right after payment',
    `Plan duration: ${durationEn}`,
    warrantyEn,
    'Saved in Orders & sent automatically via Telegram bot',
  ];

  return {
    formatSample,
    deliverableTitleFa,
    deliverableTitleEn,
    warrantyFa,
    warrantyEn,
    durationFa,
    durationEn,
    featuresFa,
    featuresEn,
    postNoteFa,
    postNoteEn: cleanNoteEn,
  };
}

export function mapProdSellerItemToShopProduct(
  item: ProdSellerProduct,
  opts: { marginPct: number; usdToIrtRate: number; starsPerUsd: number; sortOrder?: number },
): ShopProductView {
  const cleanName = item.name.trim();
  const slug = makeProdSellerSlug(cleanName, item.id);
  const cls = classifyProdSellerItem(item);
  const parsed = parseDeliverableInfo(item);

  const costUsdMicros = Math.max(10_000, Math.round(Number(item.price || 0) * 1_000_000));
  const priceUsdMicros = computeMarginPriceUsdMicros(costUsdMicros, opts.marginPct);
  const resolvedIrt = resolveVariantIrt(priceUsdMicros, null, opts.usdToIrtRate);
  const resolvedStars = resolveVariantStars(priceUsdMicros, null, opts.starsPerUsd);
  const stockCount = item.inStock ? (typeof item.stock === 'number' && item.stock > 0 ? item.stock : 50) : 0;

  const badgeEn = item.sold >= 1500 ? 'Hot' : item.sold >= 400 ? 'Top pick' : '';
  const badgeFa = item.sold >= 1500 ? 'پرفروش' : item.sold >= 400 ? 'برگزیده' : '';

  const variant: ShopVariantView = {
    id: `ps-${item.id}`,
    productSlug: slug,
    titleFa: parsed.durationFa,
    titleEn: parsed.durationEn,
    subtitleFa: item.requiresEmailActivation ? 'فعال‌سازی روی ایمیل شما' : 'تحویل آنی خودکار',
    subtitleEn: item.requiresEmailActivation ? 'On your email' : 'Instant delivery',
    durationLabelFa: parsed.durationFa,
    durationLabelEn: parsed.durationEn,
    priceUsdMicros,
    priceIrtManual: null,
    resolvedIrt,
    costUsdMicros,
    profitMarginPct: opts.marginPct,
    priceMode: 'margin_auto',
    supplierType: 'prodseller',
    supplierProductId: item.id,
    requiresEmailActivation: Boolean(item.requiresEmailActivation),
    priceStarsManual: null,
    resolvedStars,
    deliveryType: 'prodseller',
    creditUsdMicros: 0,
    availableStock: stockCount,
    maxQty: item.requiresEmailActivation ? 5 : 10,
    sortOrder: 10,
    enabled: item.inStock,
  };

  return {
    slug,
    categorySlug: cls.categorySlug,
    section: cls.section,
    brand: cls.brand,
    brandColor: cls.brandColor,
    coverTheme: cls.coverTheme,
    imageUrl: (item.imageUrl || '').trim(),
    supplierType: 'prodseller',
    supplierProductId: item.id,
    profitMarginPct: opts.marginPct,
    priceMode: 'margin_auto',
    deliverableTitleFa: parsed.deliverableTitleFa,
    deliverableTitleEn: parsed.deliverableTitleEn,
    deliverableFormatSample: parsed.formatSample,
    postPurchaseNoteFa: parsed.postNoteFa,
    postPurchaseNoteEn: parsed.postNoteEn,
    titleFa: cleanName,
    titleEn: cleanName,
    subtitleFa: `${parsed.durationFa} · ${item.requiresEmailActivation ? 'فعال‌سازی ایمیلی' : 'تحویل آنی'}`,
    subtitleEn: `${parsed.durationEn} · ${item.requiresEmailActivation ? 'Email activation' : 'Instant delivery'}`,
    descriptionFa: parsed.postNoteFa,
    descriptionEn: parsed.postNoteEn,
    badgeFa,
    badgeEn,
    heroPills: [cls.brand, parsed.durationEn],
    featuresFa: parsed.featuresFa,
    featuresEn: parsed.featuresEn,
    warrantyFa: parsed.warrantyFa,
    warrantyEn: parsed.warrantyEn,
    requiresInput: Boolean(item.requiresEmailActivation),
    inputLabelFa: item.requiresEmailActivation ? 'ایمیل شخصی جهت فعال‌سازی' : '',
    inputLabelEn: item.requiresEmailActivation ? 'Your email for activation' : '',
    inputPlaceholder: item.requiresEmailActivation ? 'you@gmail.com' : '',
    rating: item.sold >= 500 ? 4.9 : 4.8,
    soldCount: Math.max(10, Number(item.sold || 0)),
    todaysPick: item.sold >= 1000,
    featured: item.sold >= 500,
    enabled: item.inStock,
    sortOrder: opts.sortOrder ?? 100,
    minIrt: resolvedIrt,
    maxIrt: resolvedIrt,
    minUsdMicros: priceUsdMicros,
    maxUsdMicros: priceUsdMicros,
    totalStock: stockCount,
    variants: [variant],
  };
}

export function mapProdSellerCatalogToShopProducts(
  items: ProdSellerProduct[],
  opts: { marginPct?: number; usdToIrtRate?: number; starsPerUsd?: number; onlyInStock?: boolean } = {},
): ShopProductView[] {
  const marginPct = opts.marginPct ?? SHOP_DEFAULT_SETTINGS.defaultProfitMarginPct;
  const usdToIrtRate = opts.usdToIrtRate ?? SHOP_DEFAULT_SETTINGS.usdToIrtRate;
  const starsPerUsd = opts.starsPerUsd ?? SHOP_DEFAULT_SETTINGS.starsPerUsd;
  const filtered = opts.onlyInStock ? items.filter((x) => x.inStock) : items;

  // Sort by popularity (sold desc) so bestsellers surface first naturally
  const sorted = [...filtered].sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0));
  return sorted.map((item, idx) =>
    mapProdSellerItemToShopProduct(item, {
      marginPct,
      usdToIrtRate,
      starsPerUsd,
      sortOrder: (idx + 2) * 10,
    }),
  );
}

/**
 * Loads the REAL storefront catalog:
 * 1. Tries Postgres `getShopCatalog(db)`. If DB has live products (including any ProdSeller-synced or custom admin products), returns them directly!
 * 2. If DB is unreachable OR has not imported ProdSeller products yet while `PRODSELLER_API_KEY` is configured,
 *    fetches the LIVE ProdSeller API catalog (in-stock products with default margin + real images) alongside Vigas native `vigas-api` credit!
 */
export async function loadLiveStorefrontCatalog(db?: Db | null): Promise<{
  catalog: ShopCatalogData;
  source: 'db' | 'prodseller_live' | 'preview';
  dbConnected: boolean;
}> {
  let dbCatalog: ShopCatalogData | null = null;
  let dbConnected = false;

  if (db) {
    try {
      dbCatalog = await getShopCatalog(db);
      dbConnected = true;
      const hasRealSupplierProducts = dbCatalog.products.some((p) => p.supplierType === 'prodseller');
      if (hasRealSupplierProducts) {
        return { catalog: dbCatalog, source: 'db', dbConnected: true };
      }
    } catch {
      dbConnected = false;
    }
  }

  // Fetch REAL live ProdSeller catalog whenever API key is available
  const apiKey = await resolveProdSellerApiKey(dbConnected ? db : null);
  const settings: ShopSettingsData = dbCatalog?.settings ?? {
    ...SHOP_DEFAULT_SETTINGS,
    hasProdSellerKey: Boolean(apiKey),
  };

  if (apiKey) {
    try {
      const rawItems = await fetchProdSellerProducts(apiKey);
      const livePsProducts = mapProdSellerCatalogToShopProducts(rawItems, {
        marginPct: settings.defaultProfitMarginPct || 30,
        usdToIrtRate: settings.usdToIrtRate || 96_500,
        starsPerUsd: settings.starsPerUsd || 55,
        onlyInStock: true,
      });

      if (livePsProducts.length > 0) {
        // Keep Vigas native API Credit product alongside live ProdSeller products
        const basePreview = getPreviewShopCatalog();
        const vigasApi =
          dbCatalog?.products.find((p) => p.slug === 'vigas-api') ??
          basePreview.products.find((p) => p.slug === 'vigas-api');

        const combinedProducts = vigasApi ? [vigasApi, ...livePsProducts] : livePsProducts;
        const categories = (dbCatalog?.categories.length ? dbCatalog.categories : SHOP_SEED_CATEGORIES.map((c) => ({ ...c, enabled: true, productCount: 0 }))).map(
          (c) => ({
            ...c,
            productCount: combinedProducts.filter((p) => p.categorySlug === c.slug && p.enabled).length,
          }),
        );

        return {
          catalog: { settings, categories, products: combinedProducts },
          source: 'prodseller_live',
          dbConnected,
        };
      }
    } catch (err) {
      console.error('[prodseller] Live catalog fetch failed:', err instanceof Error ? err.message : err);
    }
  }

  if (dbCatalog && dbCatalog.products.length > 0) {
    return { catalog: dbCatalog, source: 'db', dbConnected: true };
  }

  return { catalog: getPreviewShopCatalog(), source: 'preview', dbConnected };
}

/**
 * For cached, prerendered shop pages: never wait longer than `ms` for the database or
 * the ProdSeller API. A slow upstream otherwise fails the whole `next build`
 * ("use cache" function took too long). Falls back to the preview catalog; the
 * client re-hydrates live data from /api/shop/bootstrap.
 */
export async function loadStorefrontCatalogWithin(db: Db | null, ms = 20_000): Promise<ShopCatalogData> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<ShopCatalogData>((resolve) => {
    timer = setTimeout(() => {
      console.error(`[prodseller] Storefront catalog took longer than ${ms}ms; using preview catalog.`);
      resolve(getPreviewShopCatalog());
    }, ms);
  });
  try {
    return await Promise.race([
      loadLiveStorefrontCatalog(db).then((r) => r.catalog, () => getPreviewShopCatalog()),
      fallback,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// ── Automated Order Fulfillment & Activation Polling via ProdSeller ─────────

function formatDeliveredPayload(res: ProdSellerOrderResponse): string {
  if (Array.isArray(res.deliveredKeys) && res.deliveredKeys.length > 0) {
    return res.deliveredKeys.join('\n---\n');
  }
  if (res.deliveredKey) return res.deliveredKey;
  return '';
}

/**
 * Triggers real ProdSeller order fulfillment for a paid order (`status === 'paid'`).
 * Uses `Idempotency-Key: vigas_ord_${order.id}` so retries are 100% safe and never double-charged.
 */
export async function fulfillOrderViaProdSeller(
  db: Db,
  order: ShopOrderView,
): Promise<ShopOrderView> {
  if (order.kind !== 'product' || order.status === 'delivered' || order.status === 'rejected' || order.status === 'refunded') {
    return order;
  }
  if (!order.variantId) return order;

  const info = await getShopVariantSupplierInfo(db, order.variantId);
  if (!info || info.supplierType !== 'prodseller' || !info.supplierProductId) {
    return order;
  }

  const apiKey = await resolveProdSellerApiKey(db);
  if (!apiKey) {
    return (
      (await setShopOrderSupplierResult(db, order.id, {
        supplierType: 'prodseller',
        supplierStatus: 'missing_api_key',
        supplierError: 'کلید API تأمین‌کننده ProdSeller تنظیم نشده است.',
      })) ?? order
    );
  }

  // If already submitted to ProdSeller previously, poll instead of re-creating
  if (order.supplierOrderId) {
    return syncProdSellerOrderStatus(db, order);
  }

  const cleanInput = order.customerInput.trim();
  const emailsList = cleanInput
    ? cleanInput
        .split(/[\n,;]+/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [];

  let emailParam: string | undefined;
  let emailsParam: string[] | undefined;
  if (info.requiresEmailActivation) {
    if (order.qty > 1) {
      emailsParam =
        emailsList.length >= order.qty
          ? emailsList.slice(0, order.qty)
          : Array.from({ length: order.qty }, (_, i) => emailsList[i] ?? emailsList[0] ?? cleanInput);
    } else {
      emailParam = emailsList[0] ?? cleanInput;
    }
  }

  try {
    const res = await createProdSellerOrder(apiKey, {
      productId: info.supplierProductId,
      quantity: order.qty,
      email: emailParam,
      emails: emailsParam,
      idempotencyKey: `vigas_ord_${order.id}`,
    });

    const deliveredPayload = formatDeliveredPayload(res);
    const isDelivered = res.status === 'delivered' && Boolean(deliveredPayload);
    const note =
      order.edition === 'fa'
        ? info.postPurchaseNoteFa || info.postPurchaseNoteEn || order.postPurchaseNote
        : info.postPurchaseNoteEn || info.postPurchaseNoteFa || order.postPurchaseNote;

    const updated = await setShopOrderSupplierResult(db, order.id, {
      supplierType: 'prodseller',
      supplierOrderId: res.orderId,
      supplierStatus: res.status,
      supplierError: null,
      activationInstructions: res.activationInstructions ?? null,
      deliveryPayload: isDelivered ? deliveredPayload : null,
      postPurchaseNote: note ?? null,
      status: isDelivered ? 'delivered' : 'paid',
    });

    // Check low balance asynchronously for logs
    getShopSettings(db).catch(() => undefined);
    return updated ?? order;
  } catch (err) {
    const status = err instanceof ProdSellerApiError ? err.status : 500;
    const rawMsg = err instanceof Error ? err.message : 'Supplier order failed';
    const friendlyError =
      status === 402
        ? `موجودی حساب ProdSeller ناکافی است (402): ${rawMsg}. پس از شارژ حساب روی «تلاش مجدد تحویل» کلیک کنید.`
        : status === 409
          ? `محصول در انبار ProdSeller ناموجود است (409): ${rawMsg}`
          : `خطای ProdSeller (${status}): ${rawMsg}`;

    const updated = await setShopOrderSupplierResult(db, order.id, {
      supplierType: 'prodseller',
      supplierStatus: `error_${status}`,
      supplierError: friendlyError,
      status: 'paid',
    });
    return updated ?? order;
  }
}

export async function syncProdSellerOrderStatus(db: Db, order: ShopOrderView): Promise<ShopOrderView> {
  if (!order.supplierOrderId) return order;
  const apiKey = await resolveProdSellerApiKey(db);
  if (!apiKey) return order;

  try {
    const remote = await fetchProdSellerOrder(apiKey, order.supplierOrderId);
    const payload = formatDeliveredPayload(remote);
    const isDelivered = remote.status === 'delivered' && Boolean(payload);

    const updated = await setShopOrderSupplierResult(db, order.id, {
      supplierStatus: remote.status,
      supplierError: null,
      activationInstructions: remote.activationInstructions ?? order.activationInstructions,
      deliveryPayload: isDelivered ? payload : order.deliveryPayload,
      status: isDelivered ? 'delivered' : order.status,
    });
    return updated ?? order;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Status poll failed';
    await setShopOrderSupplierResult(db, order.id, { supplierError: msg }).catch(() => undefined);
    return order;
  }
}
