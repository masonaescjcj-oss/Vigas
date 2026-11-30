import { getDb, validateShopCoupon, type ShopCurrency } from '@vigas/db';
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

  const code = String(body.code ?? '').trim();
  const currency: ShopCurrency = body.currency === 'usd' ? 'usd' : 'irt';
  const subtotal = Math.max(0, Math.round(Number(body.subtotal ?? 0)));

  if (PREVIEW_MODE) {
    if (code.toUpperCase() === 'VIGAS10') {
      return privateJson({
        code: 'VIGAS10',
        discount: Math.round(subtotal * 0.1),
        labelFa: '۱۰٪ تخفیف (VIGAS10)',
        labelEn: '10% OFF (VIGAS10)',
      });
    }
    return apiError(400, 'invalid_coupon', 'کد تخفیف معتبر نیست.');
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);
    const result = await validateShopCoupon(db, { code, userId: user.id, currency, subtotal });
    return privateJson(result);
  } catch (err) {
    return apiError(400, 'invalid_coupon', err instanceof Error ? err.message : 'کد تخفیف معتبر نیست.');
  }
}
