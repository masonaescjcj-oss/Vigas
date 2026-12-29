import { z } from 'zod';
import { REPORT_REASONS, createContentReport, getDb } from '@vigas/db';
import { apiError, privateJson, rateLimit, readJson, requireAuth } from '@/lib/http';

const schema = z.object({
  reason: z.enum(REPORT_REASONS),
  comment: z.string().max(1000).optional(),
  model: z.string().max(200).optional(),
  prompt: z.string().max(20_000).optional(),
  answer: z.string().min(1).max(50_000),
});

/** Flags an AI answer from the apps for review in /admin/reports. */
export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  const limited = rateLimit(`report:${auth.user.id}`, 10, 60_000);
  if (limited) return limited;
  const body = await readJson(req, schema);
  if (!body.ok) return body.res;
  try {
    const id = await createContentReport(getDb(), {
      userId: auth.user.id,
      modelId: body.data.model ?? null,
      reason: body.data.reason,
      comment: body.data.comment ?? null,
      prompt: body.data.prompt ?? null,
      answer: body.data.answer,
    });
    return privateJson({ ok: true, id });
  } catch (err) {
    console.error('[api/app/report]', err);
    return apiError(500, 'report_failed', 'Could not send the report. Please try again.');
  }
}
