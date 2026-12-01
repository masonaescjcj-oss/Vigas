import { getDb, saveShopMedia } from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { apiError, privateJson } from '@/lib/http';
import { PREVIEW_MESSAGE, PREVIEW_MODE } from '@/lib/preview';

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml']);
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  if (PREVIEW_MODE) return apiError(503, 'preview_mode', PREVIEW_MESSAGE);

  try {
    const contentType = req.headers.get('content-type') ?? '';
    let mimeType = '';
    let dataBase64 = '';
    let filename = '';
    let sizeBytes = 0;

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('file');
      if (!(file instanceof File)) {
        return apiError(400, 'missing_file', 'لطفاً یک فایل تصویر انتخاب کنید.');
      }
      mimeType = (file.type || 'image/png').toLowerCase();
      if (!ALLOWED_MIMES.has(mimeType)) {
        return apiError(400, 'invalid_mime', 'فرمت مجاز تصویر: PNG, JPG, WebP, GIF, SVG');
      }
      if (file.size > MAX_BYTES) {
        return apiError(413, 'file_too_large', 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
      }
      const buf = Buffer.from(await file.arrayBuffer());
      dataBase64 = buf.toString('base64');
      filename = file.name || 'upload';
      sizeBytes = buf.length;
    } else {
      const body = (await req.json().catch(() => ({}))) as { dataUrl?: string; filename?: string };
      const raw = String(body.dataUrl ?? '').trim();
      const match = raw.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) {
        return apiError(400, 'invalid_data_url', 'تصویر ارسالی معتبر نیست.');
      }
      mimeType = match[1]!.toLowerCase();
      if (!ALLOWED_MIMES.has(mimeType)) {
        return apiError(400, 'invalid_mime', 'فرمت مجاز تصویر: PNG, JPG, WebP, GIF, SVG');
      }
      dataBase64 = match[2]!;
      sizeBytes = Math.floor((dataBase64.length * 3) / 4);
      if (sizeBytes > MAX_BYTES) {
        return apiError(413, 'file_too_large', 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
      }
      filename = String(body.filename ?? 'upload');
    }

    const db = getDb();
    const saved = await saveShopMedia(db, { mimeType, dataBase64, filename, sizeBytes });
    return privateJson({ ok: true, id: saved.id, url: saved.url, sizeBytes, mimeType });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
