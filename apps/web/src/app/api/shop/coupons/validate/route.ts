import { getDb, validateShopCoupon, validateUserCouponCode, type ShopCurrency } from '@vigas/db';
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
  const categorySlug = typeof body.categorySlug === 'string' ? body.categorySlug : null;

  if (PREVIEW_MODE) {
    const upper = code.toUpperCase();
    if (upper === 'VIGAS10' || upper === 'WELCOME10') {
      return privateJson({
        code: upper,
        percentOff: 10,
        discount: Math.round(subtotal * 0.1),
        labelFa: `۱۰٪ تخفیف (${upper})`,
        labelEn: `10% OFF (${upper})`,
      });
    }
    return apiError(400, 'invalid_coupon', 'کد تخفیف معتبر نیست.');
  }

  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req);

    // 1. Check user-earned coupon tickets first
    const userTicket = await validateUserCouponCode(db, { userId: user.id, code, categorySlug });
    if (userTicket.valid) {
      const discount = Math.round((subtotal * userTicket.percentOff) / 100);
      return privateJson({
        code: code.toUpperCase(),
        percentOff: userTicket.percentOff,
        discount,
        labelFa: `${userTicket.percentOff}٪ تخفیف (${code.toUpperCase()})`,
        labelEn: `${userTicket.percentOff}% OFF (${code.toUpperCase()})`,
        source: 'user_ticket',
      });
    }

    // 2. Fallback to global shop_coupons
    const result = await validateShopCoupon(db, { code, userId: user.id, currency, subtotal });
    return privateJson(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'کد تخفیف معتبر نیست.';
    if (msg.includes('password authentication') || msg.includes('ECONNREFUSED') || msg.includes('Failed query')) {
      const upper = code.toUpperCase();
      if (upper === 'VIGAS10' || upper === 'WELCOME10') {
        return privateJson({
          code: upper,
          percentOff: 10,
          discount: Math.round(subtotal * 0.1),
          labelFa: `۱۰٪ تخفیف (${upper})`,
          labelEn: `10% OFF (${upper})`,
        });
      }
    }
    return apiError(400, 'invalid_coupon', msg);
  }
}
