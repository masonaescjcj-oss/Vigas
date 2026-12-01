import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { adminSyncProdSellerPricesAndStock, getDb, listPendingSupplierOrders } from '@vigas/db';
import { serverEnv } from '@/lib/env';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { fetchProdSellerProducts, resolveProdSellerApiKey, syncProdSellerOrderStatus } from '@/lib/prodseller';
import { notifyCustomerOrderUpdate } from '@/lib/shop-server';

function isAuthorizedCron(req: Request): boolean {
  const secret = (process.env.CRON_SECRET ?? '').trim() || serverEnv().internalToken;
  if (!secret) return false;
  const header = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  const xCron = (req.headers.get('x-cron-secret') ?? '').trim();
  const token = header || xCron;
  if (!token || token.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

async function handleSync(req: Request) {
  if (!isAuthorizedCron(req)) {
    return apiError(401, 'unauthorized', 'Invalid cron authorization token.');
  }
  if (PREVIEW_MODE) {
    return privateJson({ ok: true, skipped: true });
  }

  try {
    const db = getDb();
    const apiKey = await resolveProdSellerApiKey(db);
    if (!apiKey) {
      return privateJson({ ok: true, skipped: true, reason: 'PRODSELLER_API_KEY not configured' });
    }

    const remoteProducts = await fetchProdSellerProducts(apiKey, { skipCache: true });
    const syncRes = await adminSyncProdSellerPricesAndStock(db, remoteProducts);

    const pendingOrders = await listPendingSupplierOrders(db, 30);
    let deliveredNow = 0;
    for (const ord of pendingOrders) {
      const updated = await syncProdSellerOrderStatus(db, ord);
      if (updated.status === 'delivered') {
        deliveredNow++;
        await notifyCustomerOrderUpdate(updated).catch(() => undefined);
      }
    }

    revalidateTag('shop', { expire: 0 });
    return privateJson({
      ok: true,
      syncedVariants: syncRes.updatedVariants,
      checkedOrders: pendingOrders.length,
      deliveredNow,
    });
  } catch (err) {
    return apiError(500, 'cron_sync_failed', err instanceof Error ? err.message : 'Shop sync failed.');
  }
}

export async function GET(req: Request) {
  return handleSync(req);
}

export async function POST(req: Request) {
  return handleSync(req);
}
