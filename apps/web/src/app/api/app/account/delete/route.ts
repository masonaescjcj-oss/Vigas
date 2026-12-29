import { z } from 'zod';
import { deleteUserAccount, getDb } from '@vigas/db';
import { apiError, privateJson, rateLimit, readJson, requireAuth } from '@/lib/http';

const schema = z.object({ confirm: z.literal(true) });

/**
 * Deletes the signed-in user's account (in-app deletion, required by Google Play and the App Store).
 * Personal data and every session and API key go at once; billing rows stay, unlinked, for accounting.
 */
export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  const limited = rateLimit(`account-delete:${auth.user.id}`, 3, 60_000);
  if (limited) return limited;
  const body = await readJson(req, schema);
  if (!body.ok) return body.res;
  try {
    await deleteUserAccount(getDb(), auth.user.id);
  } catch (err) {
    console.error('[api/app/account/delete]', err);
    return apiError(500, 'delete_failed', 'Could not delete the account. Please try again.');
  }
  return privateJson({ ok: true });
}
