import {
  computeUniqueCardAmount,
  createShopOrder,
  generateDeliveryCode,
  getDb,
  getShopOrderById,
  listShopOrdersForUser,
  markUserCouponUsed,
  quoteShopOrder,
  setShopOrderPaymentInfo,
  type ShopEdition,
  type ShopPaymentMethod,
} from '@vigas/db';
import { activePaymentMode } from '@/lib/avexpay';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import { fulfillOrderViaProdSeller } from '@/lib/prodseller';
import {
  createOxaPayInvoice,
  createTelegramStarsInvoiceLink,
  fulfillPaidOrderWithSupplier,
  notifyAdminShopOrder,
  notifyCustomerOrderUpdate,
  resolveOrCreateShopUser,
  startShopAvexPayCheckout,
} from '@/lib/shop-server';

const VALID_METHODS = new Set<ShopPaymentMethod>(['wallet', 'avexpay', 'oxapay', 'card', 'stars']);

export async function GET(req: Request) {
  if (PREVIEW_MODE) return privateJson({ orders: [] });
  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);
    const orders = await listShopOrdersForUser(db, user.id, 50);
    return privateJson({ orders });
  } catch {
    return privateJson({ orders: [] });
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const rawMethod = String(body.paymentMethod ?? 'wallet') as ShopPaymentMethod;
  const paymentMethod: ShopPaymentMethod = VALID_METHODS.has(rawMethod) ? rawMethod : 'wallet';
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';

  if (PREVIEW_MODE) {
    const mockId = `VG-${Math.floor(1000 + Math.random() * 9000)}`;
    return privateJson({
      previewMode: true,
      mode: 'instant',
      order: {
        id: mockId,
        status: paymentMethod === 'card' ? 'pending_review' : 'delivered',
        deliveryPayload: generateDeliveryCode('VG'),
        exactIrtAmount: computeUniqueCardAmount(Number(body.baseIrt ?? 869_000)),
      },
    });
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
    });

    const variantId = String(body.variantId ?? '').trim();
    if (!variantId) return apiError(400, 'invalid_input', 'variantId is required.');

    const qty = Math.max(1, Math.floor(Number(body.qty) || 1));
    const resolvedEdition: ShopEdition = body.edition === 'en' ? 'en' : body.edition === 'fa' ? 'fa' : user.edition;
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode : null;
    const useBonus = body.useBonus !== false;
    const useWalletCash = Boolean(body.useWalletCash);

    if (body.action === 'quote') {
      const { quote } = await quoteShopOrder(db, {
        userId: user.id,
        variantId,
        qty,
        edition: resolvedEdition,
        couponCode,
        useBonus,
        useWalletCash,
      });
      return privateJson({ quote });
    }

    const customerInput = typeof body.customerInput === 'string' ? body.customerInput : '';
    const returnPath = typeof body.returnPath === 'string' && body.returnPath.startsWith('/') ? body.returnPath : '/shop';

    let order = await createShopOrder(db, {
      userId: user.id,
      variantId,
      qty,
      edition: resolvedEdition,
      paymentMethod,
      customerInput,
      couponCode,
      useBonus,
      useWalletCash,
    });

    if (couponCode) {
      await markUserCouponUsed(db, user.id, couponCode, order.id).catch(() => undefined);
    }

    const exactIrtAmount = paymentMethod === 'card' ? computeUniqueCardAmount(order.payableIrt) : undefined;

    // If fully covered by wallet/bonus -> trigger ProdSeller fulfillment immediately if supplier-backed!
    if (order.payableAmount === 0) {
      if (order.status === 'paid' && (order.supplierType === 'prodseller' || order.deliveryType === 'prodseller')) {
        order = await fulfillOrderViaProdSeller(db, order);
      }
      await notifyCustomerOrderUpdate(order).catch(() => undefined);
      await notifyAdminShopOrder(order, 'paid').catch(() => undefined);
      return privateJson({ order, mode: 'instant' });
    }

    if (paymentMethod === 'avexpay') {
      const payMode = activePaymentMode();
      if (payMode === 'test') {
        order = (await fulfillPaidOrderWithSupplier(db, order.id, { paymentRef: `avex_test:${order.id}` })) ?? order;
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
        return apiError(
          501,
          'stars_not_configured',
          resolvedEdition === 'fa'
            ? 'پرداخت با Telegram Stars پس از تنظیم توکن ربات تلگرام فعال می‌شود.'
            : 'Telegram Stars checkout activates once TELEGRAM_SHOP_BOT_TOKEN is configured.',
        );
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

    return privateJson({ order, mode: 'manual_receipt', exactIrtAmount });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ثبت سفارش با خطا مواجه شد.';
    if (msg.includes('password authentication') || msg.includes('ECONNREFUSED') || msg.includes('Failed query')) {
      const mockId = `VG-${Math.floor(1000 + Math.random() * 9000)}`;
      return privateJson({
        previewMode: true,
        mode: 'instant',
        order: {
          id: mockId,
          edition,
          status: paymentMethod === 'card' ? 'pending_review' : 'delivered',
          deliveryPayload: generateDeliveryCode('VG'),
          exactIrtAmount: computeUniqueCardAmount(Number(body.baseIrt ?? 869_000)),
        },
      });
    }
    return apiError(400, 'order_failed', msg);
  }
}

export async function PATCH(req: Request) {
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
    const orderId = String(body.orderId ?? '').trim();
    const paymentRef = String(body.paymentRef ?? '').trim().slice(0, 120);
    const cardLast4 = String(body.cardLast4 ?? '').replace(/[^0-9]/g, '').slice(0, 4);
    if (!orderId || !paymentRef) {
      return apiError(400, 'invalid_input', 'شماره سفارش و کد رهگیری/رسید الزامی است.');
    }

    const existing = await getShopOrderById(db, orderId);
    if (!existing || existing.userId !== user.id) {
      return apiError(404, 'not_found', 'سفارش یافت نشد.');
    }
    if (existing.status !== 'awaiting_payment' && existing.status !== 'pending_review') {
      return apiError(400, 'invalid_state', 'وضعیت این سفارش قابل ثبت رسید نیست.');
    }

    const updated = await setShopOrderPaymentInfo(db, orderId, {
      paymentRef,
      cardLast4: cardLast4 || null,
      status: 'pending_review',
    });
    if (updated) {
      await notifyAdminShopOrder(updated, 'new_review').catch(() => undefined);
    }
    return privateJson({ order: updated });
  } catch (err) {
    return apiError(400, 'receipt_failed', err instanceof Error ? err.message : 'خطا در ثبت رسید.');
  }
}
