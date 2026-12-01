import { timingSafeEqual } from 'node:crypto';
import {
  getDb,
  getShopOrderById,
  getShopSettings,
  rejectShopOrder,
  upsertShopUser,
} from '@vigas/db';
import { absoluteUrl } from '@/lib/env';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { loadLiveStorefrontCatalog } from '@/lib/prodseller';
import {
  fulfillPaidOrderWithSupplier,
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

  // 1. Telegram Stars Pre-Checkout Query (must answer within 10s)
  if (update.pre_checkout_query) {
    const pq = update.pre_checkout_query;
    const payload = String(pq.invoice_payload ?? '');
    const orderId = payload.startsWith('shop_stars:') ? payload.slice('shop_stars:'.length) : '';
    let order = null;
    try {
      const db = getDb();
      order = orderId ? await getShopOrderById(db, orderId) : null;
    } catch {
      order = null;
    }
    if (order && (order.status === 'rejected' || order.status === 'refunded')) {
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
      try {
        const db = getDb();
        if (isApprove) {
          const fulfilled = await fulfillPaidOrderWithSupplier(db, orderId, { paymentRef: `tg_admin:${cq.from?.id ?? 'admin'}` });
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
      } catch {
        await tgBotApi('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: '⚠️ خطا در اتصال به دیتابیس. لطفاً دوباره تلاش کنید.',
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
      try {
        const db = getDb();
        const fulfilled = await fulfillPaidOrderWithSupplier(db, orderId, { paymentRef: chargeId });
        if (fulfilled) {
          await notifyCustomerOrderUpdate(fulfilled).catch(() => undefined);
          await notifyAdminShopOrder(fulfilled, 'paid').catch(() => undefined);
        }
      } catch {
        // ignore transient DB error
      }
    }
    return privateJson({ ok: true });
  }

  // 3B. Commands (`/start ref_XXX`, `/shop`, `/wallet`, `/tasks`, `/orders`, `/support`)
  const text = String(msg.text ?? '').trim();
  const chatId = msg.chat?.id;
  const from = msg.from;
  if (!chatId || !from || !text.startsWith('/')) {
    return privateJson({ ok: true });
  }

  const [cmdRaw, argRaw] = text.split(/\s+/, 2);
  const cmd = (cmdRaw ?? '').split('@')[0]?.toLowerCase();

  // Parse `/start p_<slug>`, `/start p_<slug>_ref_<code_>`, or `/start ref_<code_>`
  let productSlugParam: string | null = null;
  let refParam: string | null = null;
  if (argRaw) {
    if (argRaw.startsWith('p_')) {
      const rest = argRaw.slice(2);
      const refIdx = rest.indexOf('_ref_');
      if (refIdx > 0) {
        productSlugParam = rest.slice(0, refIdx).trim().toLowerCase();
        refParam = rest.slice(refIdx + 5).trim() || null;
      } else {
        productSlugParam = rest.trim().toLowerCase();
      }
    } else if (argRaw.startsWith('ref_')) {
      refParam = argRaw.slice(4).trim() || null;
    } else {
      refParam = argRaw.trim() || null;
    }
  }

  const live = await loadLiveStorefrontCatalog(null);
  let settings = live.catalog.settings;
  let catalogProducts = live.catalog.products;
  let firstName = from.first_name ? String(from.first_name) : 'کاربر ویگاس';
  let isFa = !from.language_code || String(from.language_code).toLowerCase().startsWith('fa');
  let totalIrt = 0;
  let totalUsdMicros = 0;
  let refCode = `TG${String(from.id).slice(-6)}`;

  try {
    const db = getDb();
    const user = await upsertShopUser(db, {
      tgId: String(from.id),
      tgUsername: from.username ? String(from.username) : null,
      firstName,
      lastName: from.last_name ? String(from.last_name) : null,
      languageCode: from.language_code ? String(from.language_code) : 'fa',
      refCodeFromLink: refParam,
    });
    settings = await getShopSettings(db);
    if (productSlugParam) {
      const dbLive = await loadLiveStorefrontCatalog(db).catch(() => null);
      if (dbLive?.catalog.products.length) catalogProducts = dbLive.catalog.products;
    }
    firstName = user.firstName || firstName;
    isFa = user.edition === 'fa';
    totalIrt = user.wallet.totalIrt;
    totalUsdMicros = user.wallet.totalUsdMicros;
    refCode = user.refCode || refCode;
  } catch {
    // Gracefully proceed with Telegram sender profile & live ProdSeller catalog
  }

  if (cmd === '/start' && productSlugParam) {
    const prod = catalogProducts.find((x) => x.slug.toLowerCase() === productSlugParam);
    if (prod) {
      const minUsd = (prod.minUsdMicros / 1_000_000).toFixed(prod.minUsdMicros % 1_000_000 === 0 ? 0 : 2);
      const minIrt = Math.round((prod.minUsdMicros / 1_000_000) * settings.usdToIrtRate);
      const productMiniUrl = absoluteUrl(
        `/tg-shop?product=${encodeURIComponent(prod.slug)}${refParam ? `&ref=${encodeURIComponent(refParam)}` : ''}`,
      );
      const productWebUrl = `https://shop.vigas.app/p/${encodeURIComponent(prod.slug)}`;
      const caption = isFa
        ? `✨ <b>${prod.titleFa}</b>\n${prod.subtitleFa}\n\n💰 شروع قیمت: <b>${minIrt.toLocaleString('fa-IR')} تومان</b> ($${minUsd})\n🛡 ${prod.warrantyFa || 'گارانتی کامل و تحویل آنی'}\n\n👇 برای مشاهده پلن‌ها و خرید فوری کلیک کنید:`
        : `✨ <b>${prod.titleEn}</b>\n${prod.subtitleEn}\n\n💰 Starting from: <b>$${minUsd}</b>\n🛡 ${prod.warrantyEn || 'Full warranty · instant delivery'}\n\n👇 Tap below to view plans and buy instantly:`;

      await tgBotApi('sendMessage', {
        chat_id: chatId,
        text: caption,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: isFa ? `🛍 مشاهده و خرید ${prod.titleFa}` : `🛍 Open ${prod.titleEn}`, web_app: { url: productMiniUrl } }],
            [
              { text: isFa ? '🏠 همه محصولات' : '🏠 All products', web_app: { url: absoluteUrl('/tg-shop') } },
              { text: isFa ? '🌐 نسخه وب' : '🌐 Web page', url: productWebUrl },
            ],
          ],
        },
      });
      return privateJson({ ok: true });
    }
  }

  const miniAppUrl = absoluteUrl(`/tg-shop${refParam ? `?ref=${encodeURIComponent(refParam)}` : ''}`);

  if (cmd === '/start' || cmd === '/shop') {
    const welcome = isFa
      ? `🔥 سلام <b>${firstName}</b>! به <b>${settings.shopNameFa}</b> خوش آمدید.\n\n✨ خرید فوری اشتراک‌های اورجینال هوش مصنوعی (ChatGPT Plus، Claude Pro، Gemini، Cursor)، شارژ آنی API ویگاس، تلگرام پریمیوم، استارز و گیفت‌کارت.\n\n🎁 با انجام تسک‌ها و باکس‌های جایزه، <b>موجودی رایگان کیف‌پول</b> و اشتراک هدیه بگیرید!\n\n👇 برای ورود به فروشگاه دکمه زیر را بزنید:`
      : `🔥 Welcome <b>${firstName}</b> to <b>${settings.shopNameEn}</b>!\n\n✨ Instant AI subscriptions (ChatGPT Plus, Claude Pro, Gemini, Cursor), Vigas API Credits, Telegram Premium, Stars & Gift Cards.\n\n🎁 Complete tasks & reward boxes to earn <b>free store balance</b>!\n\n👇 Tap below to launch the Mini App:`;

    const rows: Array<Array<Record<string, unknown>>> = [
      [{ text: isFa ? '🛍 ورود به فروشگاه ویگاس' : '🛍 Open Vigas Store', web_app: { url: miniAppUrl } }],
      [
        { text: isFa ? '🎁 تسک‌ها و باکس جایزه' : '🎁 Tasks & Boxes', web_app: { url: absoluteUrl('/tg-shop?tab=tasks') } },
        { text: isFa ? '💳 کیف پول' : '💳 Wallet', web_app: { url: absoluteUrl('/tg-shop?tab=wallet') } },
      ],
      [{ text: isFa ? '🌐 نسخه وب (shop.vigas.app)' : '🌐 Web Store (shop.vigas.app)', url: 'https://shop.vigas.app' }],
    ];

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
      '/wallet': 'wallet',
      '/tasks': 'tasks',
      '/orders': 'orders',
      '/support': 'profile',
    };
    const tab = tabMap[cmd] || 'store';
    const reply = isFa
      ? `👤 کاربر: <b>${firstName}</b>\n💰 موجودی تومانی: <b>${totalIrt.toLocaleString('fa-IR')} تومان</b>\n💵 موجودی دلاری: <b>$${(totalUsdMicros / 1_000_000).toFixed(2)}</b>\n🔗 کد دعوت شما: <code>${refCode}</code>`
      : `👤 Member: <b>${firstName}</b>\n💵 USD Balance: <b>$${(totalUsdMicros / 1_000_000).toFixed(2)}</b>\n💰 IRT Balance: <b>${totalIrt.toLocaleString('en-US')} IRT</b>\n🔗 Referral Code: <code>${refCode}</code>`;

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
