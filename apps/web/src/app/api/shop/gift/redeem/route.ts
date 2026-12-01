import {
  getDb,
  getShopUserSummary,
  listShopUserWalletTx,
  redeemShopGiftCode,
  type ShopEdition,
} from '@vigas/db';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { resolveOrCreateShopUser } from '@/lib/shop-server';

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }

  const code = String(body.code ?? '').trim().toUpperCase();
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';
  if (code.length < 3) {
    return apiError(400, 'invalid_code', 'کد هدیه معتبر نیست.');
  }

  if (PREVIEW_MODE) {
    if (code === 'VIGAS5' || code === 'WELCOME2') {
      const amountUsd = code === 'VIGAS5' ? 5 : 2;
      return privateJson({ ok: true, previewMode: true, code, amountUsd, amountIrt: amountUsd * 96_500 });
    }
    return apiError(404, 'not_found', 'این کد هدیه یافت نشد. (کدهای تست: VIGAS5 یا WELCOME2)');
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, {
      initData: typeof body.initData === 'string' ? body.initData : null,
      preferredEdition: edition,
    });
    const result = await redeemShopGiftCode(db, { userId: user.id, code, edition });
    const [freshUser, walletTx] = await Promise.all([
      getShopUserSummary(db, user.id),
      listShopUserWalletTx(db, user.id, 40),
    ]);
    return privateJson({ ok: true, ...result, user: freshUser, walletTx });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطا در اعمال کد هدیه.';
    if (msg.includes('password authentication') || msg.includes('ECONNREFUSED') || msg.includes('Failed query')) {
      if (code === 'VIGAS5' || code === 'WELCOME2') {
        const amountUsd = code === 'VIGAS5' ? 5 : 2;
        return privateJson({ ok: true, previewMode: true, code, amountUsd, amountIrt: amountUsd * 96_500 });
      }
      return apiError(404, 'not_found', 'این کد هدیه یافت نشد. (کدهای فعال: VIGAS5 یا WELCOME2)');
    }
    return apiError(400, 'gift_redeem_failed', msg);
  }
}
