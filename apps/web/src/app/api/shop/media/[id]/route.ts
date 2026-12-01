import { getDb, getShopMedia } from '@vigas/db';
import { PREVIEW_MODE } from '@/lib/preview';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  if (PREVIEW_MODE) return new Response('Not found', { status: 404 });
  const { id } = await context.params;
  if (!id || id.length > 80) return new Response('Not found', { status: 404 });

  try {
    const db = getDb();
    const media = await getShopMedia(db, id);
    if (!media) return new Response('Not found', { status: 404 });

    const bytes = Buffer.from(media.dataBase64, 'base64');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': media.mimeType,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Media unavailable', { status: 503 });
  }
}
