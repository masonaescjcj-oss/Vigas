import { NextResponse } from 'next/server';
import { getDb, updateShopUserEdition, type ShopEdition } from '@vigas/db';
import { apiError } from '@/lib/http';
import { PREVIEW_MODE } from '@/lib/preview';
import { attachShopSessionCookie, resolveOrCreateShopUser, signShopSessionToken } from '@/lib/shop-server';

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, 'invalid_json', 'Body must be valid JSON.');
  }
  const edition: ShopEdition = body.edition === 'en' ? 'en' : 'fa';
  if (PREVIEW_MODE) {
    return NextResponse.json({ edition });
  }
  try {
    const db = getDb();
    const { user } = await resolveOrCreateShopUser(db, req, { preferredEdition: edition });
    const updated = await updateShopUserEdition(db, user.id, edition);
    const token = signShopSessionToken({ userId: user.id, tgId: user.tgId, edition });
    const res = NextResponse.json(
      { edition, user: updated, sessionToken: token },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
    attachShopSessionCookie(res, token);
    return res;
  } catch {
    return NextResponse.json({ edition, previewMode: true });
  }
}
