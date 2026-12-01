import { revalidateTag } from 'next/cache';
import {
  adminAddShopStockItems,
  adminAdjustShopWallet,
  adminDeleteShopCoupon,
  adminDeleteShopGiftCode,
  adminDeleteShopProduct,
  adminDeleteShopQuest,
  adminDeleteShopTask,
  adminDeleteShopVariant,
  adminDeliverShopOrder,
  adminGetShopOverview,
  adminImportProdSellerCatalog,
  adminReviewTaskSubmission,
  adminSaveShopCoupon,
  adminSaveShopGiftCode,
  adminSaveShopProduct,
  adminSaveShopQuest,
  adminSaveShopTask,
  adminSaveShopVariant,
  adminSyncProdSellerPricesAndStock,
  adminToggleShopQuest,
  adminUpdateShopSettings,
  getDb,
  getShopOrderById,
  rejectShopOrder,
} from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { buildAdminOverviewPayload, loadProdSellerStatus } from '@/lib/admin-shop-server';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import {
  fetchProdSellerProducts,
  fulfillOrderViaProdSeller,
  mapProdSellerCatalogToShopProducts,
  resolveProdSellerApiKey,
  syncProdSellerOrderStatus,
} from '@/lib/prodseller';
import {
  fulfillPaidOrderWithSupplier,
  notifyCustomerOrderUpdate,
  registerTelegramShopWebhook,
} from '@/lib/shop-server';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);
  try {
    const payload = await buildAdminOverviewPayload();
    return privateJson(payload);
  } catch (err) {
    return adminErrorResponse(err);
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const action = String(body.action ?? '').trim();
  const db = getDb();

  try {
    switch (action) {
      case 'prodseller_status': {
        const prodseller = await loadProdSellerStatus(db, true);
        return privateJson({ ok: true, prodseller });
      }
      case 'prodseller_import': {
        const apiKey = await resolveProdSellerApiKey(db);
        if (!apiKey) return apiError(400, 'missing_api_key', 'کلید API سرویس ProdSeller تنظیم نشده است.');
        const remote = await fetchProdSellerProducts(apiKey, { skipCache: true });
        const selectedIds = Array.isArray(body.productIds)
          ? new Set(body.productIds.map((x) => String(x)))
          : null;
        const onlyInStock = body.onlyInStock !== false;
        const filtered = selectedIds && selectedIds.size > 0
          ? remote.filter((p) => selectedIds.has(p.id))
          : onlyInStock
            ? remote.filter((p) => p.inStock)
            : remote;

        const marginPct = Math.max(0, Math.min(1000, Number(body.marginPct ?? 30)));
        const overview = await adminGetShopOverview(db);
        const mapped = mapProdSellerCatalogToShopProducts(filtered, {
          marginPct,
          usdToIrtRate: overview.settings.usdToIrtRate,
          starsPerUsd: overview.settings.starsPerUsd,
          onlyInStock: false,
        });
        const result = await adminImportProdSellerCatalog(db, mapped, {
          replaceNonSupplierSeeds: Boolean(body.replaceNonSupplierSeeds),
        });
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, ...result });
      }
      case 'prodseller_sync': {
        const apiKey = await resolveProdSellerApiKey(db);
        if (!apiKey) return apiError(400, 'missing_api_key', 'کلید API سرویس ProdSeller تنظیم نشده است.');
        const remote = await fetchProdSellerProducts(apiKey, { skipCache: true });
        const result = await adminSyncProdSellerPricesAndStock(db, remote);
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, ...result });
      }
      case 'prodseller_retry_order': {
        const orderId = String(body.orderId ?? '').trim();
        const existing = await getShopOrderById(db, orderId);
        if (!existing) return apiError(404, 'not_found', 'سفارش یافت نشد.');
        const updated = await fulfillOrderViaProdSeller(db, existing);
        if (updated.status === 'delivered') {
          await notifyCustomerOrderUpdate(updated).catch(() => undefined);
        }
        return privateJson({ ok: true, order: updated });
      }
      case 'prodseller_poll_order': {
        const orderId = String(body.orderId ?? '').trim();
        const existing = await getShopOrderById(db, orderId);
        if (!existing) return apiError(404, 'not_found', 'سفارش یافت نشد.');
        const wasDelivered = existing.status === 'delivered';
        const updated = await syncProdSellerOrderStatus(db, existing);
        if (!wasDelivered && updated.status === 'delivered') {
          await notifyCustomerOrderUpdate(updated).catch(() => undefined);
        }
        return privateJson({ ok: true, order: updated });
      }
      case 'save_settings': {
        const settings = await adminUpdateShopSettings(
          db,
          (body.settings as Parameters<typeof adminUpdateShopSettings>[1]) ?? {},
        );
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, settings });
      }
      case 'register_webhook': {
        const result = await registerTelegramShopWebhook();
        return privateJson(result);
      }
      case 'approve_order': {
        const orderId = String(body.orderId ?? '').trim();
        const order = await fulfillPaidOrderWithSupplier(db, orderId, { paymentRef: `admin:${auth.user.email}` });
        if (order) await notifyCustomerOrderUpdate(order).catch(() => undefined);
        return privateJson({ ok: true, order });
      }
      case 'deliver_order': {
        const order = await adminDeliverShopOrder(db, {
          orderId: String(body.orderId ?? '').trim(),
          deliveryPayload: String(body.deliveryPayload ?? ''),
          adminNote: typeof body.adminNote === 'string' ? body.adminNote : undefined,
        });
        if (order) await notifyCustomerOrderUpdate(order).catch(() => undefined);
        return privateJson({ ok: true, order });
      }
      case 'reject_order': {
        const order = await rejectShopOrder(
          db,
          String(body.orderId ?? '').trim(),
          typeof body.adminNote === 'string' ? body.adminNote : undefined,
        );
        if (order) await notifyCustomerOrderUpdate(order).catch(() => undefined);
        return privateJson({ ok: true, order });
      }
      case 'review_task_submission': {
        const res = await adminReviewTaskSubmission(db, {
          submissionId: String(body.submissionId ?? '').trim(),
          decision: body.decision === 'reject' ? 'reject' : 'approve',
          adminEmail: auth.user.email,
          note: typeof body.note === 'string' ? body.note : undefined,
        });
        return privateJson({ ok: true, ...res });
      }
      case 'toggle_quest': {
        await adminToggleShopQuest(db, {
          id: String(body.id ?? '').trim(),
          enabled: Boolean(body.enabled),
        });
        return privateJson({ ok: true });
      }
      case 'save_quest': {
        const saved = await adminSaveShopQuest(
          db,
          (body.quest as Parameters<typeof adminSaveShopQuest>[1]) ?? ({} as Parameters<typeof adminSaveShopQuest>[1]),
        );
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_quest': {
        await adminDeleteShopQuest(db, String(body.id ?? ''));
        return privateJson({ ok: true });
      }
      case 'save_gift_code': {
        const saved = await adminSaveShopGiftCode(db, {
          code: String(body.code ?? ''),
          amountUsd: Number(body.amountUsd ?? 5),
          maxUses: body.maxUses != null ? Number(body.maxUses) : null,
          enabled: body.enabled !== false,
        });
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_gift_code': {
        await adminDeleteShopGiftCode(db, String(body.code ?? ''));
        return privateJson({ ok: true });
      }
      case 'save_product': {
        const saved = await adminSaveShopProduct(
          db,
          (body.product as Parameters<typeof adminSaveShopProduct>[1]) ?? ({} as Parameters<typeof adminSaveShopProduct>[1]),
        );
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_product': {
        await adminDeleteShopProduct(db, String(body.slug ?? ''));
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true });
      }
      case 'save_variant': {
        const saved = await adminSaveShopVariant(
          db,
          (body.variant as Parameters<typeof adminSaveShopVariant>[1]) ?? ({} as Parameters<typeof adminSaveShopVariant>[1]),
        );
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_variant': {
        await adminDeleteShopVariant(db, String(body.id ?? ''));
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true });
      }
      case 'add_stock': {
        const res = await adminAddShopStockItems(db, {
          variantId: String(body.variantId ?? ''),
          rawLines: String(body.rawLines ?? ''),
        });
        return privateJson({ ok: true, ...res });
      }
      case 'save_task': {
        const saved = await adminSaveShopTask(
          db,
          (body.task as Parameters<typeof adminSaveShopTask>[1]) ?? ({} as Parameters<typeof adminSaveShopTask>[1]),
        );
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_task': {
        await adminDeleteShopTask(db, String(body.id ?? ''));
        return privateJson({ ok: true });
      }
      case 'save_coupon': {
        const saved = await adminSaveShopCoupon(
          db,
          (body.coupon as Parameters<typeof adminSaveShopCoupon>[1]) ?? ({} as Parameters<typeof adminSaveShopCoupon>[1]),
        );
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_coupon': {
        await adminDeleteShopCoupon(db, String(body.code ?? ''));
        return privateJson({ ok: true });
      }
      case 'adjust_wallet': {
        const updated = await adminAdjustShopWallet(db, {
          userId: String(body.userId ?? ''),
          currency: body.currency === 'usd' ? 'usd' : 'irt',
          bucket: body.bucket === 'bonus' ? 'bonus' : 'cash',
          delta: Number(body.delta ?? 0),
          note: typeof body.note === 'string' ? body.note : undefined,
        });
        return privateJson({ ok: true, user: updated });
      }
      default:
        return apiError(400, 'unknown_action', `Unknown admin shop action "${action}".`);
    }
  } catch (err) {
    return adminErrorResponse(err);
  }
}
