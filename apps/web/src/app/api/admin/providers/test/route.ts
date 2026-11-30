import { getDb, loadActiveUpstreamProviderBySlug, loadDecryptedUpstreamKeyById } from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { probeUpstreamProvider } from '@/lib/dynamic-router';
import { apiError, privateJson } from '@/lib/http';

/**
 * Live connection & auth tester for any upstream provider or individual stored key.
 * Decrypts the key server-side and probes the provider's lightweight models/auth endpoint.
 */
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;

  let body: { providerSlug?: string; keyId?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  try {
    const db = getDb();
    if (body.keyId) {
      const found = await loadDecryptedUpstreamKeyById(db, body.keyId);
      if (!found) {
        return apiError(404, 'not_found', 'Upstream key not found or could not be decrypted.');
      }
      const probe = await probeUpstreamProvider({
        slug: found.provider.slug,
        kind: found.provider.kind,
        baseUrl: found.provider.baseUrl,
        apiKey: found.key,
      });
      return privateJson({ ...probe, providerSlug: found.provider.slug, keyLabel: found.label });
    }

    const slug = String(body.providerSlug ?? '')
      .trim()
      .toLowerCase();
    if (!slug) return apiError(400, 'invalid_input', '"providerSlug" or "keyId" is required.');

    const provider = await loadActiveUpstreamProviderBySlug(db, slug);
    if (!provider) return apiError(404, 'not_found', `Provider "${slug}" not found.`);
    const firstKey = provider.keys[0];
    if (!firstKey) {
      return apiError(400, 'no_keys', `Provider "${slug}" has no enabled API keys to test. Add a key first.`);
    }

    const probe = await probeUpstreamProvider({
      slug: provider.slug,
      kind: provider.kind,
      baseUrl: provider.baseUrl,
      apiKey: firstKey.key,
    });
    return privateJson({ ...probe, providerSlug: provider.slug, keyLabel: firstKey.label });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
