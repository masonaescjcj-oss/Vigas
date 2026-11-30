import { timingSafeEqual } from 'node:crypto';
import {
  fulfillPaidShopOrder,
  getDb,
  getShopOrderById,
  getShopSettings,
  rejectShopOrder,
  upsertShopUser,
} from '@vigas/db';
import { absoluteUrl } from '@/lib/env';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import {
  notifyAdminShopOrder,
  notifyCustomerOrderUpdate,
  shopAdminChatId,
  shopBotToken,
  shopWebhookSecret,
  tgBotApi,
} from '@/lib/shop-server';

interface TelegramUpdate {
  pre_checkout_query?: {
    id: string;
    invoice_payload?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    from?: { id?: string | number };
    message?: { chat?: { id?: string | number } };
  };
  message?: {
    text?: string;
    chat?: { id?: string | number };
    from?: {
      id: string | number;
      username?: string;
      first_name?: string;
      last_name?: string;
      language_code?: string;
    };
    successful_payment?: {
      invoice_payload?: string;
      telegram_payment_charge_id?: string;
    };
  };
}

export async function POST(req: Request) {
  if (PREVIEW_MODE || !shopBotToken()) {
    return privateJson({ ok: true, skipped: true });
  }

  const expectedSecret = shopWebhookSecret();
  if (expectedSecret) {
    const got = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
    if (got.length !== expectedSecret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expectedSecret))) {
      return apiError(401, 'invalid_telegram_secret', 'Invalid Telegram webhook secret token.');
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return apiError(400, 'invalid_json', 'Malformed Telegram update.');
  }

  const db = getDb();

  // 1. Telegram Stars Pre-Checkout Query (must answer within 10s)
  if (update.pre_checkout_query) {
    const pq = update.pre_checkout_query;
    const payload = String(pq.invoice_payload ?? '');
    const orderId = payload.startsWith('shop_stars:') ? payload.slice('shop_stars:'.length) : '';
    const order = orderId ? await getShopOrderById(db, orderId) : null;
    if (!order || order.status === 'rejected' || order.status === 'refunded') {
      await tgBotApi('answerPreCheckoutQuery', {
        pre_checkout_query_id: pq.id,
        ok: false,
        error_message: 'این سفارش دیگر معتبر نیست. لطفاً سفارش جدیدی ثبت کنید.',
      });
    } else {
      await tgBotApi('answerPreCheckoutQuery', {
        pre_checkout_query_id: pq.id,
        ok: true,
      });
    }
    return privateJson({ ok: true });
  }

  // 2. Admin Inline Button Callback Queries (`shop_approve:ORD-...` / `shop_reject:ORD-...`)
  if (update.callback_query) {
    const cq = update.callback_query;
    const data = String(cq.data ?? '');
    const fromChatId = String(cq.message?.chat?.id ?? cq.from?.id ?? '');
    const adminChat = shopAdminChatId();

    if (adminChat && fromChatId === adminChat && (data.startsWith('shop_approve:') || data.startsWith('shop_reject:'))) {
      const isApprove = data.startsWith('shop_approve:');
      const orderId = data.split(':')[1] ?? '';
      if (isApprove) {
        const fulfilled = await fulfillPaidShopOrder(db, orderId, { paymentRef: `tg_admin:${cq.from?.id ?? 'admin'}` });
        if (fulfilled) {
          await notifyCustomerOrderUpdate(fulfilled).catch(() => undefined);
        }
        await tgBotApi('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: `✅ سفارش ${orderId} تایید شد (${fulfilled?.status ?? 'paid'})`,
        });
      } else {
        const rejected = await rejectShopOrder(db, orderId, 'رد شده توسط ادمین در تلگرام');
        if (rejected) {
          await notifyCustomerOrderUpdate(rejected).catch(() => undefined);
        }
        await tgBotApi('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: `❌ سفارش ${orderId} رد و وجه کیف‌پول بازگردانده شد.`,
        });
      }
      return privateJson({ ok: true });
    }

    await tgBotApi('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => undefined);
    return privateJson({ ok: true });
  }

  // 3. Messages: Successful Stars Payment OR Bot Commands (`/start`, `/shop`, etc.)
  const msg = update.message;
  if (!msg) return privateJson({ ok: true });

  // 3A. Successful Telegram Stars payment
  if (msg.successful_payment) {
    const sp = msg.successful_payment;
    const payload = String(sp.invoice_payload ?? '');
    if (payload.startsWith('shop_stars:')) {
      const orderId = payload.slice('shop_stars:'.length);
      const chargeId = String(sp.telegram_payment_charge_id ?? `stars_${orderId}`);
      const fulfilled = await fulfillPaidShopOrder(db, orderId, { paymentRef: chargeId });
      if (fulfilled) {
        await notifyCustomerOrderUpdate(fulfilled).catch(() => undefined);
        await notifyAdminShopOrder(fulfilled, 'paid').catch(() => undefined);
      }
    }
    return privateJson({ ok: true });
  }

  // 3B. Commands (`/start ref_XXX`, `/shop`, `/wallet`, `/tasks`, `/support`)
  const text = String(msg.text ?? '').trim();
  const chatId = msg.chat?.id;
  const from = msg.from;
  if (!chatId || !from || !text.startsWith('/')) {
    return privateJson({ ok: true });
  }

  const [cmdRaw, argRaw] = text.split(/\s+/, 2);
  const cmd = (cmdRaw ?? '').split('@')[0]?.toLowerCase();
  const refParam = argRaw?.startsWith('ref_') ? argRaw.slice(4) : argRaw || null;

  const user = await upsertShopUser(db, {
    tgId: String(from.id),
    tgUsername: from.username ? String(from.username) : null,
    firstName: from.first_name ? String(from.first_name) : 'کاربر',
    lastName: from.last_name ? String(from.last_name) : null,
    languageCode: from.language_code ? String(from.language_code) : 'fa',
    refCodeFromLink: refParam,
  });
  const settings = await getShopSettings(db);
  const isFa = user.edition === 'fa';
  const miniAppUrl = absoluteUrl(`/tg-shop${refParam ? `?ref=${encodeURIComponent(refParam)}` : ''}`);

  if (cmd === '/start' || cmd === '/shop') {
    const welcome = isFa
      ? `🔥 به <b>${settings.shopNameFa}</b> خوش آمدید!\n\n✨ خرید فوری اشتراک‌های اورجینال هوش مصنوعی (ChatGPT Plus، Claude Pro، Gemini، Cursor)، شارژ آنی API ویگاس، تلگرام پریمیوم، استارز و گیفت‌کارت.\n\n🎁 با انجام تسک‌ها و دعوت دوستان، <b>موجودی رایگان کیف‌پول</b> دریافت کنید!\n\n👇 برای ورود به فروشگاه دکمه زیر را بزنید:`
      : `🔥 Welcome to <b>${settings.shopNameEn}</b>!\n\n✨ Instant AI subscriptions (ChatGPT Plus, Claude Pro, Gemini, Cursor), Vigas API Credits, Telegram Premium, Stars & Gift Cards.\n\n🎁 Complete tasks & invite friends to earn <b>free store balance</b>!\n\n👇 Tap below to launch the Mini App:`;

    const rows: Array<Array<Record<string, unknown>>> = [
      [{ text: isFa ? '🛍 ورود به فروشگاه ویگاس' : '🛍 Open Vigas Store', web_app: { url: miniAppUrl } }],
    ];
    const socialRow: Array<Record<string, unknown>> = [];
    if (settings.channelUrl) socialRow.push({ text: isFa ? '📢 کانال رسمی' : '📢 Channel', url: settings.channelUrl });
    if (settings.groupUrl) socialRow.push({ text: isFa ? '💬 گروه کامیونیتی' : '💬 Group', url: settings.groupUrl });
    if (socialRow.length > 0) rows.push(socialRow);
    rows.push([{ text: isFa ? '🌐 نسخه وبسایت (shop.vigas.app)' : '🌐 Web Store', url: absoluteUrl('/shop') }]);

    await tgBotApi('sendMessage', {
      chat_id: chatId,
      text: welcome,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: rows },
    });
    return privateJson({ ok: true });
  }

  if (cmd === '/wallet' || cmd === '/tasks' || cmd === '/orders' || cmd === '/support') {
    const tabMap: Record<string, string> = {
      '/wallet': 'balance',
      '/tasks': 'tasks',
      '/orders': 'orders',
      '/support': 'profile',
    };
    const tab = tabMap[cmd] || 'store';
    const reply = isFa
      ? `👤 کاربر: <b>${user.firstName}</b>\n💰 موجودی تومانی: <b>${user.wallet.totalIrt.toLocaleString('fa-IR')} تومان</b>\n💵 موجودی دلاری: <b>$${(user.wallet.totalUsdMicros / 1_000_000).toFixed(2)}</b>\n🔗 کد دعوت شما: <code>${user.refCode}</code>`
      : `👤 Member: <b>${user.firstName}</b>\n💵 USD Balance: <b>$${(user.wallet.totalUsdMicros / 1_000_000).toFixed(2)}</b>\n💰 IRT Balance: <b>${user.wallet.totalIrt.toLocaleString('en-US')} IRT</b>\n🔗 Referral Code: <code>${user.refCode}</code>`;

    await tgBotApi('sendMessage', {
      chat_id: chatId,
      text: reply,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: isFa ? '🚀 باز کردن بخش مربوطه' : '🚀 Open in Mini App', web_app: { url: absoluteUrl(`/tg-shop?tab=${tab}`) } }],
        ],
      },
    });
  }

  return privateJson({ ok: true });
}
