import {
  createShopWalletTopupOrder,
  fulfillPaidShopOrder,
  getDb,
  getShopOrderById,
  setShopOrderPaymentInfo,
  type ShopEdition,
} from '@vigas/db';
import { activePaymentMode } from '@/lib/avexpay';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import {
  createOxaPayInvoice,
  createTelegramStarsInvoiceLink,
  notifyAdminShopOrder,
  resolveOrCreateShopUser,
  startShopAvexPayCheckout,
} from '@/lib/shop-server';

export async function POST(req: Request) {
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);
    const edition: ShopEdition = body.edition === 'en' ? 'en' : body.edition === 'fa' ? 'fa' : user.edition;
    const rawMethod = String(body.paymentMethod ?? 'avexpay');
    const paymentMethod =
      rawMethod === 'oxapay' || rawMethod === 'card' || rawMethod === 'stars' ? rawMethod : 'avexpay';
    const returnPath = typeof body.returnPath === 'string' && body.returnPath.startsWith('/') ? body.returnPath : '/tg-shop';

    // Accept amountIrt for FA or amountUsd for EN
    const amount =
      edition === 'fa'
        ? Math.round(Number(body.amountIrt ?? body.amount ?? 0))
        : Math.round(Number(body.amountUsd ?? 0) * 1_000_000);

    let order = await createShopWalletTopupOrder(db, {
      userId: user.id,
      edition,
      amount,
      paymentMethod,
    });

    if (paymentMethod === 'avexpay') {
      const payMode = activePaymentMode();
      if (payMode === 'test') {
        order = (await fulfillPaidShopOrder(db, order.id, { paymentRef: `avex_test:${order.id}` })) ?? order;
        return privateJson({ order, mode: 'instant' });
      }
      if (payMode === 'avexpay') {
        const session = await startShopAvexPayCheckout(db, order, returnPath);
        order = (await getShopOrderById(db, order.id)) ?? order;
        return privateJson({ order, mode: 'redirect', checkoutUrl: session.checkoutUrl });
      }
      return apiError(501, 'avexpay_not_configured', 'درگاه AvexPay هنوز فعال نشده است.');
    }

    if (paymentMethod === 'oxapay') {
      const inv = await createOxaPayInvoice(db, order, returnPath);
      order = (await getShopOrderById(db, order.id)) ?? order;
      return privateJson({ order, mode: 'redirect', checkoutUrl: inv.checkoutUrl });
    }

    if (paymentMethod === 'stars') {
      const invoiceUrl = await createTelegramStarsInvoiceLink(order);
      if (!invoiceUrl) {
        return apiError(501, 'stars_not_configured', 'توکن ربات تلگرام هنوز تنظیم نشده است.');
      }
      order = (await setShopOrderPaymentInfo(db, order.id, { checkoutUrl: invoiceUrl })) ?? order;
      return privateJson({ order, mode: 'stars_invoice', invoiceUrl });
    }

    const paymentRef = typeof body.paymentRef === 'string' ? body.paymentRef.trim() : '';
    const cardLast4 = typeof body.cardLast4 === 'string' ? body.cardLast4.replace(/[^0-9]/g, '').slice(0, 4) : '';
    if (paymentRef) {
      order =
        (await setShopOrderPaymentInfo(db, order.id, {
          paymentRef,
          cardLast4: cardLast4 || null,
          status: 'pending_review',
        })) ?? order;
      await notifyAdminShopOrder(order, 'new_review').catch(() => undefined);
    }

    return privateJson({ order, mode: 'manual_receipt' });
  } catch (err) {
    return apiError(400, 'topup_failed', err instanceof Error ? err.message : 'خطا در ثبت درخواست شارژ کیف‌پول.');
  }
}
