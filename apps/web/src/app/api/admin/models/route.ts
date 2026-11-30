import { revalidateTag } from 'next/cache';
import {
  adminBatchImportModels,
  adminDeleteEndpoint,
  adminDeleteModel,
  adminListCatalog,
  adminListUpstreamProviders,
  adminSaveEndpoint,
  adminSaveModel,
  getDb,
} from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { reloadGatewayPools } from '@/lib/admin-gateway';
import { apiError, privateJson } from '@/lib/http';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  try {
    const db = getDb();
    const [models, upstreamProviders] = await Promise.all([
      adminListCatalog(db),
      adminListUpstreamProviders(db).catch(() => []),
    ]);
    const providers = upstreamProviders.map((p) => ({
      slug: p.slug,
      name: p.name,
      kind: p.kind,
      enabled: p.enabled,
      activeKeys: p.keys.filter((k) => k.enabled).length,
    }));
    return privateJson({ models, providers });
  } catch (err) {
    return adminErrorResponse(err);
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  let body: { kind?: 'model' | 'endpoint' | 'batch_import'; [k: string]: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  try {
    const db = getDb();
    const result =
      body.kind === 'endpoint'
        ? await adminSaveEndpoint(db, body as never)
        : body.kind === 'batch_import'
          ? await adminBatchImportModels(db, body as never)
          : await adminSaveModel(db, body as never);
    revalidateTag('models', { expire: 0 });
    const reload = await reloadGatewayPools();
    return privateJson({ ...result, reload });
  } catch (err) {
    return adminErrorResponse(err);
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const url = new URL(req.url);
  const modelId = url.searchParams.get('modelId')?.trim();
  const provider = url.searchParams.get('provider')?.trim();
  if (!modelId) return apiError(400, 'invalid_input', 'Query parameter "modelId" is required.');
  try {
    if (provider) await adminDeleteEndpoint(getDb(), provider, modelId);
    else await adminDeleteModel(getDb(), modelId);
    revalidateTag('models', { expire: 0 });
    const reload = await reloadGatewayPools();
    return privateJson({ ok: true, reload });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
