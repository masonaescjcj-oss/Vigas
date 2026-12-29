import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import {
  computeUniqueCardAmount,
  fulfillPaidShopOrder,
  getDecryptedOxapayKey,
  getPreviewShopCatalog,
  getShopOrderById,
  getShopSettings,
  getShopUserSummary,
  setShopOrderPaymentInfo,
  upsertShopUser,
  type Db,
  type ShopEdition,
  type ShopOrderView,
  type ShopSettingsData,
  type ShopUserSummary,
} from '@vigas/db';
import { getCurrentUser } from './auth';
import { activePaymentMode, createAvexPayCheckout, fetchAvexPayCheckout } from './avexpay';
import { absoluteUrl, serverEnv } from './env';
import { PREVIEW_MODE } from './preview';
import { fulfillOrderViaProdSeller } from './prodseller';

export const SHOP_SESSION_COOKIE = 'vg_shop_sess';
const SHOP_SESSION_TTL_SEC = 60 * 60 * 24 * 60; // 60 days

/**
 * True when an error means Postgres is unreachable or rejecting our credentials.
 * Shop routes answer 503 then: never a made-up order, code or reward.
 */
export function isShopDbDown(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string } | null)?.code;
  return (
    code === '28P01' ||
    code === 'ECONNREFUSED' ||
    /password authentication|ECONNREFUSED|ENOTFOUND|connect_timeout|DATABASE_URL/i.test(msg)
  );
}

export const SHOP_DB_DOWN_MESSAGE = {
  fa: 'فروشگاه موقتاً در دسترس نیست. چند دقیقه دیگر دوباره تلاش کنید.',
  en: 'The store is temporarily unavailable. Please try again in a few minutes.',
};

export function shopBotToken(): string {
  return (process.env.TELEGRAM_SHOP_BOT_TOKEN ?? process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
}

export function shopAdminChatId(): string {
  return (process.env.TELEGRAM_ADMIN_CHAT_ID ?? '').trim();
}

export function shopWebhookSecret(): string {
  return (process.env.TELEGRAM_WEBHOOK_SECRET ?? '').trim();
}

function sessionSigningKey(): Buffer {
  const env = serverEnv();
  const raw =
    (process.env.SHOP_SECRET ?? '').trim() ||
    shopBotToken() ||
    env.internalToken ||
    (process.env.UPSTREAM_KEYS_SECRET ?? '').trim() ||
    `vigas-shop-fallback:${env.supabaseAnonKey}`;
  return createHash('sha256').update(`vigas:shop:sess:v1:${raw}`).digest();
}

interface ShopSessionPayload {
  uid: string;
  tgId?: string | null;
  ed?: ShopEdition;
  exp: number;
}

export function signShopSessionToken(input: { userId: string; tgId?: string | null; edition?: ShopEdition }): string {
  const payload: ShopSessionPayload = {
    uid: input.userId,
    ...(input.tgId ? { tgId: input.tgId } : {}),
    ...(input.edition ? { ed: input.edition } : {}),
    exp: Math.floor(Date.now() / 1000) + SHOP_SESSION_TTL_SEC,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', sessionSigningKey()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyShopSessionToken(token: string | null | undefined): ShopSessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot >= token.length - 1) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac('sha256', sessionSigningKey()).update(body).digest('base64url');
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<ShopSessionPayload>;
    if (!parsed.uid || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      uid: String(parsed.uid),
      tgId: parsed.tgId ? String(parsed.tgId) : null,
      ed: parsed.ed === 'en' ? 'en' : 'fa',
      exp: Number(parsed.exp),
    };
  } catch {
    return null;
  }
}

export function attachShopSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SHOP_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: serverEnv().production,
    path: '/',
    maxAge: SHOP_SESSION_TTL_SEC,
  });
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function readShopSessionFromRequest(req: Request): Promise<ShopSessionPayload | null> {
  const authHeader = req.headers.get('authorization') ?? '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const verified = verifyShopSessionToken(authHeader.slice(7).trim());
    if (verified) return verified;
  }
  const fromShopHeader = req.headers.get('x-shop-session');
  if (fromShopHeader) {
    const verified = verifyShopSessionToken(fromShopHeader.trim());
    if (verified) return verified;
  }
  const fromCookie = readCookieFromHeader(req.headers.get('cookie'), SHOP_SESSION_COOKIE);
  if (fromCookie) {
    const verified = verifyShopSessionToken(fromCookie);
    if (verified) return verified;
  }
  try {
    const jar = await cookies();
    const c = jar.get(SHOP_SESSION_COOKIE)?.value;
    if (c) return verifyShopSessionToken(c);
  } catch {
    // ignore outside request cookie context
  }
  return null;
}

export interface VerifiedTelegramUser {
  tgId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  languageCode: string;
  photoUrl: string | null;
  startParam: string | null;
}

/**
 * Verifies Telegram Mini App `WebApp.initData` using official HMAC-SHA256 (`WebAppData`).
 * When `TELEGRAM_SHOP_BOT_TOKEN` is not configured yet, parses `initData` only in non-strict preview
 * if no hash spoof is attempted, otherwise requires strict HMAC verification in production when token exists.
 */
export function verifyTelegramWebAppInitData(initDataRaw: string): VerifiedTelegramUser | null {
  const trimmed = initDataRaw.trim();
  if (!trimmed) return null;
  const params = new URLSearchParams(trimmed);
  const hash = params.get('hash');
  const userJson = params.get('user');
  if (!hash || !userJson) return null;

  const token = shopBotToken();
  if (token) {
    const pairs: string[] = [];
    for (const [k, v] of params.entries()) {
      if (k === 'hash') continue;
      pairs.push(`${k}=${v}`);
    }
    pairs.sort();
    const dataCheckString = pairs.join('\n');
    const secretKey = createHmac('sha256', 'WebAppData').update(token).digest();
    const computedHash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    if (computedHash.length !== hash.length || !timingSafeEqual(Buffer.from(computedHash), Buffer.from(hash))) {
      return null;
    }
    const authDate = Number(params.get('auth_date') || 0);
    if (authDate > 0 && Math.floor(Date.now() / 1000) - authDate > 86_400 * 7) {
      return null;
    }
  } else if (serverEnv().production) {
    // Never trust unverified initData in production when bot token is missing
    return null;
  }

  try {
    const u = JSON.parse(userJson) as Record<string, unknown>;
    if (!u.id) return null;
    return {
      tgId: String(u.id),
      username: u.username ? String(u.username) : null,
      firstName: String(u.first_name || 'کاربر'),
      lastName: u.last_name ? String(u.last_name) : null,
      languageCode: String(u.language_code || 'fa'),
      photoUrl: u.photo_url ? String(u.photo_url) : null,
      startParam: params.get('start_param'),
    };
  } catch {
    return null;
  }
}

export async function resolveOrCreateShopUser(
  db: Db,
  req: Request,
  opts: { initData?: string | null; refCode?: string | null; preferredEdition?: ShopEdition | null } = {},
): Promise<{ user: ShopUserSummary; sessionToken: string; fromTelegram: boolean }> {
  // 1. Telegram WebApp initData takes top priority
  if (opts.initData) {
    const tg = verifyTelegramWebAppInitData(opts.initData);
    if (tg) {
      const user = await upsertShopUser(db, {
        tgId: tg.tgId,
        tgUsername: tg.username,
        firstName: tg.firstName,
        lastName: tg.lastName,
        photoUrl: tg.photoUrl,
        languageCode: tg.languageCode,
        preferredEdition: opts.preferredEdition ?? (tg.languageCode.toLowerCase().startsWith('fa') ? 'fa' : 'en'),
        refCodeFromLink: opts.refCode || tg.startParam,
      });
      return {
        user,
        sessionToken: signShopSessionToken({ userId: user.id, tgId: user.tgId, edition: user.edition }),
        fromTelegram: true,
      };
    }
  }

  // 2. Existing signed shop session
  const existingSess = await readShopSessionFromRequest(req);
  if (existingSess) {
    const found = await getShopUserSummary(db, existingSess.uid);
    if (found) {
      // Link logged-in Vigas web user email if newly logged in
      const vigasUser = await getCurrentUser().catch(() => null);
      if (vigasUser && (!found.email || !found.vigasUserId)) {
        const linked = await upsertShopUser(db, {
          id: found.id,
          tgId: found.tgId,
          email: vigasUser.email,
          vigasUserId: vigasUser.id,
          firstName: vigasUser.name || found.firstName,
        });
        return {
          user: linked,
          sessionToken: signShopSessionToken({ userId: linked.id, tgId: linked.tgId, edition: linked.edition }),
          fromTelegram: Boolean(linked.tgId),
        };
      }
      return {
        user: found,
        sessionToken: signShopSessionToken({ userId: found.id, tgId: found.tgId, edition: found.edition }),
        fromTelegram: Boolean(found.tgId),
      };
    }
  }

  // 3. Logged-in Vigas platform user (`vigas.users`)
  const vigasUser = await getCurrentUser().catch(() => null);
  if (vigasUser) {
    const user = await upsertShopUser(db, {
      id: `vg_${vigasUser.id}`,
      vigasUserId: vigasUser.id,
      email: vigasUser.email,
      firstName: vigasUser.name || vigasUser.email.split('@')[0] || 'کاربر ویگاس',
      preferredEdition: opts.preferredEdition ?? 'fa',
      refCodeFromLink: opts.refCode,
    });
    return {
      user,
      sessionToken: signShopSessionToken({ userId: user.id, edition: user.edition }),
      fromTelegram: false,
    };
  }

  // 4. Fresh web/preview guest shop session
  const guest = await upsertShopUser(db, {
    firstName: opts.preferredEdition === 'en' ? 'Guest' : 'مهمان',
    preferredEdition: opts.preferredEdition ?? 'fa',
    refCodeFromLink: opts.refCode,
  });
  return {
    user: guest,
    sessionToken: signShopSessionToken({ userId: guest.id, edition: guest.edition }),
    fromTelegram: false,
  };
}

// ── Telegram Bot API Helpers ────────────────────────────────────────────────

export async function tgBotApi<T = unknown>(method: string, payload: Record<string, unknown>): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = shopBotToken();
  if (!token) return { ok: false, description: 'TELEGRAM_SHOP_BOT_TOKEN is not configured.' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    return (await res.json()) as { ok: boolean; result?: T; description?: string };
  } catch (err) {
    return { ok: false, description: err instanceof Error ? err.message : 'Telegram request failed' };
  }
}

export async function checkTelegramChatMembership(tgId: string, chatUsername: string): Promise<'joined' | 'not_joined' | 'unverifiable'> {
  const cleanChat = chatUsername.trim().replace(/^@/, '');
  if (!cleanChat || !shopBotToken() || !tgId) return 'unverifiable';
  const chatId = cleanChat.startsWith('-') ? cleanChat : `@${cleanChat}`;
  const res = await tgBotApi<{ status?: string }>('getChatMember', {
    chat_id: chatId,
    user_id: Number(tgId),
  });
  if (!res.ok || !res.result?.status) {
    // Bot not added as admin to channel/group yet or placeholder username
    return 'unverifiable';
  }
  const st = res.result.status;
  if (st === 'creator' || st === 'administrator' || st === 'member' || st === 'restricted') {
    return 'joined';
  }
  return 'not_joined';
}

export async function verifyUserJoinGate(
  settings: ShopSettingsData,
  tgId: string | null,
  current: { channelJoined: boolean; groupJoined: boolean },
  opts: { explicitConfirm?: boolean } = {},
): Promise<{ channelJoined: boolean; groupJoined: boolean }> {
  let channelJoined = !settings.channelUsername ? true : current.channelJoined;
  let groupJoined = !settings.groupUsername ? true : current.groupJoined;

  if (tgId && shopBotToken()) {
    if (settings.channelUsername) {
      const ch = await checkTelegramChatMembership(tgId, settings.channelUsername);
      if (ch === 'joined') channelJoined = true;
      else if (ch === 'not_joined') channelJoined = false;
      else if (opts.explicitConfirm) channelJoined = true;
    }
    if (settings.groupUsername) {
      const gr = await checkTelegramChatMembership(tgId, settings.groupUsername);
      if (gr === 'joined') groupJoined = true;
      else if (gr === 'not_joined') groupJoined = false;
      else if (opts.explicitConfirm) groupJoined = true;
    }
  } else if (opts.explicitConfirm) {
    // Web preview or bot token not wired yet: allow explicit confirm after clicking Join links
    channelJoined = true;
    groupJoined = true;
  }

  return { channelJoined, groupJoined };
}

export async function createTelegramStarsInvoiceLink(order: ShopOrderView): Promise<string | null> {
  if (!shopBotToken()) return null;
  const stars = Math.max(1, order.payableStars);
  const res = await tgBotApi<string>('createInvoiceLink', {
    title: order.edition === 'fa' ? order.titleFa.slice(0, 32) : order.titleEn.slice(0, 32),
    description:
      order.edition === 'fa'
        ? `سفارش ${order.id} در ویگاس استور`
        : `Order ${order.id} at Vigas Store`,
    payload: `shop_stars:${order.id}`,
    provider_token: '',
    currency: 'XTR',
    prices: [{ label: order.id, amount: stars }],
  });
  return res.ok && typeof res.result === 'string' ? res.result : null;
}

export async function fulfillPaidOrderWithSupplier(
  db: Db,
  orderId: string,
  opts: { paymentRef?: string | null } = {},
): Promise<ShopOrderView | null> {
  const paid = await fulfillPaidShopOrder(db, orderId, opts);
  if (!paid) return null;
  if (paid.status === 'paid' && (paid.supplierType === 'prodseller' || paid.deliveryType === 'prodseller')) {
    return fulfillOrderViaProdSeller(db, paid);
  }
  return paid;
}

export async function notifyCustomerOrderUpdate(order: ShopOrderView): Promise<void> {
  if (!order.tgId || !shopBotToken()) return;
  const isFa = order.edition === 'fa';
  const extraGuide = [order.activationInstructions, order.postPurchaseNote].filter(Boolean).join('\n').trim();
  const guideBlock = extraGuide
    ? isFa
      ? `\n\n📌 <b>راهنمای استفاده:</b>\n${extraGuide.slice(0, 600)}`
      : `\n\n📌 <b>Instructions:</b>\n${extraGuide.slice(0, 600)}`
    : '';
  let text = '';
  if (order.status === 'delivered') {
    text = isFa
      ? `✅ <b>سفارش شما تحویل داده شد!</b>\n\n📦 شماره سفارش: <code>${order.id}</code>\n🛍 محصول: ${order.titleFa}\n\n🔐 <b>اطلاعات تحویل:</b>\n<code>${order.deliveryPayload || 'فعال شد'}</code>${guideBlock}`
      : `✅ <b>Your order has been delivered!</b>\n\n📦 Order: <code>${order.id}</code>\n🛍 Item: ${order.titleEn}\n\n🔐 <b>Delivery details:</b>\n<code>${order.deliveryPayload || 'Activated'}</code>${guideBlock}`;
  } else if (order.status === 'paid') {
    text = isFa
      ? `💳 پرداخت سفارش <code>${order.id}</code> تایید شد و در صف فعال‌سازی فوری قرار گرفت.${guideBlock}`
      : `💳 Payment confirmed for order <code>${order.id}</code>! Preparing your activation now.${guideBlock}`;
  } else if (order.status === 'rejected') {
    text = isFa
      ? `⚠️ سفارش <code>${order.id}</code> تایید نشد و مبالغ کسرشده از کیف‌پول به حساب شما بازگشت داده شد.${order.adminNote ? `\nتوضیح: ${order.adminNote}` : ''}`
      : `⚠️ Order <code>${order.id}</code> was cancelled and any wallet deductions were refunded.${order.adminNote ? `\nNote: ${order.adminNote}` : ''}`;
  }
  if (!text) return;

  await tgBotApi('sendMessage', {
    chat_id: order.tgId,
    text,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [[{ text: isFa ? '🛍 مشاهده در فروشگاه' : '🛍 Open Vigas Store', web_app: { url: absoluteUrl('/tg-shop?tab=orders') } }]],
    },
  });
}

export async function notifyAdminShopOrder(order: ShopOrderView, reason: 'new_review' | 'paid'): Promise<void> {
  const adminChat = shopAdminChatId();
  if (!adminChat || !shopBotToken()) return;
  const amountLabel =
    order.currency === 'irt'
      ? order.paymentMethod === 'card'
        ? `${computeUniqueCardAmount(order.payableIrt, order.id).toLocaleString('en-US')} IRT (exact card transfer)`
        : `${order.payableIrt.toLocaleString('en-US')} IRT`
      : `$${(order.payableUsdMicros / 1_000_000).toFixed(2)}`;
  const supplierLine = order.supplierError
    ? `\n⚠️ خطای تأمین‌کننده: ${order.supplierError}`
    : order.supplierOrderId
      ? `\n🔗 ProdSeller: <code>${order.supplierOrderId}</code> (${order.supplierStatus ?? '-'})`
      : '';
  const text =
    reason === 'new_review'
      ? `🔔 <b>سفارش جدید در انتظار تایید رسید</b>\n\n🆔 کد: <code>${order.id}</code>\n📦 محصول: ${order.titleFa} (×${order.qty})\n💰 مبلغ: ${amountLabel} (${order.paymentMethod})\n🧾 کد رهگیری/رسید: <code>${order.paymentRef || '-'}</code>\n💳 ۴ رقم کارت: <code>${order.cardLast4 || '-'}</code>\n🎯 ورودی مشتری: <code>${order.customerInput || '-'}</code>`
      : `✅ <b>سفارش پرداخت شد</b>\n\n🆔 کد: <code>${order.id}</code>\n📦 محصول: ${order.titleFa} (×${order.qty})\n💰 روش: ${order.paymentMethod}\n📌 وضعیت: <b>${order.status}</b>\n🎯 ورودی مشتری: <code>${order.customerInput || '-'}</code>${supplierLine}`;

  await tgBotApi('sendMessage', {
    chat_id: adminChat,
    text,
    parse_mode: 'HTML',
    reply_markup:
      order.status === 'pending_review' || order.status === 'paid'
        ? {
            inline_keyboard: [
              [
                { text: '✅ تایید پرداخت / تحویل', callback_data: `shop_approve:${order.id}` },
                { text: '❌ رد و بازگشت وجه', callback_data: `shop_reject:${order.id}` },
              ],
              [{ text: '⚙️ پنل مدیریت فروشگاه', url: absoluteUrl('/admin/shop') }],
            ],
          }
        : undefined,
  });
}

export async function registerTelegramShopWebhook(): Promise<{ ok: boolean; webhookUrl: string; description?: string }> {
  const webhookUrl = absoluteUrl('/api/telegram/shop-webhook');
  const secret = shopWebhookSecret();
  const res = await tgBotApi('setWebhook', {
    url: webhookUrl,
    ...(secret ? { secret_token: secret } : {}),
    allowed_updates: ['message', 'callback_query', 'pre_checkout_query'],
  });
  return { ok: res.ok, webhookUrl, ...(res.description ? { description: res.description } : {}) };
}

// ── Payment Gateways: AvexPay (native Vigas) & OxaPay ───────────────────────

export async function startShopAvexPayCheckout(
  db: Db,
  order: ShopOrderView,
  returnPath = '/tg-shop',
): Promise<{ checkoutUrl: string; sessionId: string }> {
  const reference = `shop_${order.id}`;
  const cleanPath = returnPath.startsWith('/') ? returnPath : '/tg-shop';
  const successUrl = absoluteUrl(`${cleanPath}?checkout=success&order=${encodeURIComponent(order.id)}`);
  const cancelUrl = absoluteUrl(`${cleanPath}?checkout=cancelled&order=${encodeURIComponent(order.id)}`);

  const session = await createAvexPayCheckout({
    amountFiatMicros: Math.max(500_000, order.payableUsdMicros),
    reference,
    description: `Vigas Store ${order.id} — ${order.titleEn}`,
    successUrl,
    cancelUrl,
  });
  await setShopOrderPaymentInfo(db, order.id, {
    paymentRef: session.sessionId,
    checkoutUrl: session.url,
  });
  return { checkoutUrl: session.url, sessionId: session.sessionId };
}

export async function reconcileShopAvexPayOrder(db: Db, orderId: string): Promise<ShopOrderView | null> {
  const ord = await getShopOrderById(db, orderId);
  if (!ord || ord.status !== 'awaiting_payment' || ord.paymentMethod !== 'avexpay' || !ord.paymentRef) {
    return ord;
  }
  try {
    const remote = await fetchAvexPayCheckout(ord.paymentRef);
    if (remote?.normalizedStatus === 'paid') {
      const fulfilled = await fulfillPaidOrderWithSupplier(db, ord.id, { paymentRef: remote.id });
      if (fulfilled) {
        await notifyCustomerOrderUpdate(fulfilled).catch(() => undefined);
        await notifyAdminShopOrder(fulfilled, 'paid').catch(() => undefined);
      }
      return fulfilled;
    }
  } catch {
    // ignore transient lookup errors
  }
  return ord;
}

export async function createOxaPayInvoice(
  db: Db,
  order: ShopOrderView,
  returnPath = '/tg-shop',
): Promise<{ checkoutUrl: string; trackId: string }> {
  const merchantKey = await getDecryptedOxapayKey(db);
  if (!merchantKey) {
    throw new Error('کلید مرچنت OxaPay هنوز در تنظیمات فروشگاه ثبت نشده است.');
  }
  const amountUsd = Number(Math.max(0.5, order.payableUsdMicros / 1_000_000).toFixed(2));
  const cleanPath = returnPath.startsWith('/') ? returnPath : '/tg-shop';

  const res = await fetch('https://api.oxapay.com/v1/payment/invoice', {
    method: 'POST',
    headers: {
      merchant_api_key: merchantKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountUsd,
      currency: 'USD',
      lifetime: 60,
      fee_paid_by_payer: 1,
      mixed_payment: true,
      callback_url: absoluteUrl('/api/webhooks/oxapay'),
      return_url: absoluteUrl(`${cleanPath}?checkout=success&order=${encodeURIComponent(order.id)}`),
      order_id: order.id,
      description: `Vigas Store ${order.id} - ${order.titleEn}`,
    }),
    cache: 'no-store',
  });

  const payload = (await res.json().catch(() => ({}))) as {
    status?: number;
    message?: string;
    data?: { track_id?: string | number; payment_url?: string };
  };
  const trackId = String(payload.data?.track_id ?? '');
  const paymentUrl = String(payload.data?.payment_url ?? '');
  if (!res.ok || !trackId || !paymentUrl) {
    throw new Error(payload.message || `خطا در ایجاد فاکتور OxaPay (${res.status})`);
  }

  await setShopOrderPaymentInfo(db, order.id, {
    paymentRef: trackId,
    checkoutUrl: paymentUrl,
  });
  return { checkoutUrl: paymentUrl, trackId };
}

export function verifyOxaPayWebhookHmac(rawBody: string, hmacHeader: string | null, merchantKey: string): boolean {
  if (!hmacHeader || !merchantKey) return false;
  const computed = createHmac('sha512', merchantKey).update(rawBody).digest('hex');
  const cleanHeader = hmacHeader.trim().toLowerCase();
  if (computed.length !== cleanHeader.length) return false;
  return timingSafeEqual(Buffer.from(computed), Buffer.from(cleanHeader));
}

export async function getShopPaymentCapabilities(db?: Db | null) {
  const mode = activePaymentMode();
  const settings = !PREVIEW_MODE && db ? await getShopSettings(db) : getPreviewShopCatalog().settings;
  return {
    avexpay: mode === 'avexpay' || mode === 'test',
    avexpayTestMode: mode === 'test',
    oxapay: settings.hasOxapayKey,
    stars: Boolean(shopBotToken()),
    card: Boolean(settings.cardNumber.trim()),
    manualCrypto: Boolean(settings.usdtTrc20Address.trim() || settings.tonAddress.trim()),
    botConfigured: Boolean(shopBotToken()),
  };
}
