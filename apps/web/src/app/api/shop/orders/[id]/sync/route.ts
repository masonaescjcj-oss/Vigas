import { getDb, getShopOrderById } from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { syncProdSellerOrderStatus } from '@/lib/prodseller';
import { notifyCustomerOrderUpdate, resolveOrCreateShopUser } from '@/lib/shop-server';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', 'Preview mode active.');
  const { id } = await context.params;
  const orderId = (id ?? '').trim();
  if (!orderId) return apiError(400, 'invalid_input', 'Order ID is required.');

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);
    const existing = await getShopOrderById(db, orderId);
    if (!existing || existing.userId !== user.id) {
      return apiError(404, 'not_found', 'سفارش یافت نشد.');
    }

    const wasDelivered = existing.status === 'delivered';
    const updated =
      existing.supplierType === 'prodseller' && existing.supplierOrderId && existing.status !== 'delivered'
        ? await syncProdSellerOrderStatus(db, existing)
        : existing;

    if (!wasDelivered && updated.status === 'delivered') {
      await notifyCustomerOrderUpdate(updated).catch(() => undefined);
    }

    return privateJson({ ok: true, order: updated });
  } catch (err) {
    return apiError(400, 'sync_failed', err instanceof Error ? err.message : 'خطا در بررسی وضعیت سفارش.');
  }
}
