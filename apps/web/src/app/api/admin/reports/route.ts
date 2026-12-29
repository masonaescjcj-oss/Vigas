import { z } from 'zod';
import { getDb, setContentReportStatus } from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { apiError, privateJson, readJson } from '@/lib/http';

const schema = z.object({ id: z.string().min(1).max(80), status: z.enum(['open', 'reviewed', 'dismissed']) });

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const body = await readJson(req, schema);
  if (!body.ok) return body.res;
  try {
    const ok = await setContentReportStatus(getDb(), body.data.id, body.data.status);
    return ok ? privateJson({ ok: true }) : apiError(404, 'not_found', 'Report not found.');
  } catch (err) {
    return adminErrorResponse(err);
  }
}
