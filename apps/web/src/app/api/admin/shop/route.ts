import { revalidateTag } from 'next/cache';
import {
  adminAddShopStockItems,
  adminAdjustShopWallet,
  adminDeleteShopCoupon,
  adminDeleteShopGiftCode,
  adminDeleteShopProduct,
  adminDeleteShopTask,
  adminDeleteShopVariant,
  adminDeliverShopOrder,
  adminGetEngagementOverview,
  adminGetShopOverview,
  adminReviewTaskSubmission,
  adminSaveShopCoupon,
  adminSaveShopGiftCode,
  adminSaveShopProduct,
  adminSaveShopTask,
  adminSaveShopVariant,
  adminToggleShopQuest,
  adminUpdateShopSettings,
  fulfillPaidShopOrder,
  getDb,
  rejectShopOrder,
} from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';
import {
  getShopPaymentCapabilities,
  notifyCustomerOrderUpdate,
  registerTelegramShopWebhook,
} from '@/lib/shop-server';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);
  try {
    const db = getDb();
    const [overview, engagement, capabilities] = await Promise.all([
      adminGetShopOverview(db),
      adminGetEngagementOverview(db),
      getShopPaymentCapabilities(db),
    ]);
    return privateJson({ ...overview, ...engagement, capabilities });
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
      case 'save_settings': {
        const settings = await adminUpdateShopSettings(db, (body.settings as Parameters<typeof adminUpdateShopSettings>[1]) ?? {});
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, settings });
      }
      case 'register_webhook': {
        const result = await registerTelegramShopWebhook();
        return privateJson(result);
      }
      case 'approve_order': {
        const orderId = String(body.orderId ?? '').trim();
        const order = await fulfillPaidShopOrder(db, orderId, { paymentRef: `admin:${auth.user.email}` });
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
        const saved = await adminSaveShopProduct(db, (body.product as Parameters<typeof adminSaveShopProduct>[1]) ?? ({} as Parameters<typeof adminSaveShopProduct>[1]));
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_product': {
        await adminDeleteShopProduct(db, String(body.slug ?? ''));
        revalidateTag('shop', { expire: 0 });
        return privateJson({ ok: true });
      }
      case 'save_variant': {
        const saved = await adminSaveShopVariant(db, (body.variant as Parameters<typeof adminSaveShopVariant>[1]) ?? ({} as Parameters<typeof adminSaveShopVariant>[1]));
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
        const saved = await adminSaveShopTask(db, (body.task as Parameters<typeof adminSaveShopTask>[1]) ?? ({} as Parameters<typeof adminSaveShopTask>[1]));
        return privateJson({ ok: true, ...saved });
      }
      case 'delete_task': {
        await adminDeleteShopTask(db, String(body.id ?? ''));
        return privateJson({ ok: true });
      }
      case 'save_coupon': {
        const saved = await adminSaveShopCoupon(db, (body.coupon as Parameters<typeof adminSaveShopCoupon>[1]) ?? ({} as Parameters<typeof adminSaveShopCoupon>[1]));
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
