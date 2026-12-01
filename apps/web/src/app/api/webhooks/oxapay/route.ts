import {
  getDb,
  getDecryptedOxapayKey,
  getShopOrderById,
  getShopOrderByPaymentRef,
  rejectShopOrder,
} from '@vigas/db';
import { apiError } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import { fulfillPaidOrderWithSupplier, notifyAdminShopOrder, notifyCustomerOrderUpdate, verifyOxaPayWebhookHmac } from '@/lib/shop-server';

export async function POST(req: Request) {
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);

  const rawBody = await req.text();
  if (rawBody.length > 64_000) return apiError(413, 'payload_too_large', 'Payload too large.');

  const db = getDb();
  const merchantKey = await getDecryptedOxapayKey(db);
  if (!merchantKey) {
    return apiError(500, 'oxapay_not_configured', 'OxaPay merchant key is not configured.');
  }

  const hmacHeader = req.headers.get('hmac') ?? req.headers.get('HMAC');
  if (!verifyOxaPayWebhookHmac(rawBody, hmacHeader, merchantKey)) {
    return apiError(401, 'invalid_hmac', 'Invalid OxaPay HMAC signature.');
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Malformed JSON payload.');
  }

  const orderId = String(data.order_id ?? data.orderId ?? '').trim();
  const trackId = String(data.track_id ?? data.trackId ?? '').trim();
  const status = String(data.status ?? '').trim().toLowerCase();

  const order = (orderId ? await getShopOrderById(db, orderId) : null) ?? (trackId ? await getShopOrderByPaymentRef(db, trackId) : null);
  if (!order) {
    return new Response('ok', { status: 200 });
  }

  if (status === 'paid') {
    const fulfilled = await fulfillPaidOrderWithSupplier(db, order.id, { paymentRef: trackId || order.paymentRef });
    if (fulfilled) {
      await notifyCustomerOrderUpdate(fulfilled).catch(() => undefined);
      await notifyAdminShopOrder(fulfilled, 'paid').catch(() => undefined);
    }
  } else if (status === 'expired' || status === 'failed') {
    await rejectShopOrder(db, order.id, `OxaPay: ${status}`).catch(() => undefined);
  }

  // OxaPay requires HTTP 200 with body "ok"
  return new Response('ok', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
