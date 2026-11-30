import { getDb, loadActiveUpstreamProviderBySlug } from '@vigas/db';
import { adminErrorResponse, requireAdmin } from '@/lib/admin';
import { discoverUpstreamModels } from '@/lib/dynamic-router';
import { apiError, privateJson } from '@/lib/http';

/**
 * Fetches live available models from any admin-configured upstream provider
 * (OpenAI-compatible, OpenRouter, Anthropic, Gemini, or You.com) for 1-click catalog import.
 */
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;

  let body: { providerSlug?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const slug = String(body.providerSlug ?? '')
    .trim()
    .toLowerCase();
  if (!slug) return apiError(400, 'invalid_input', '"providerSlug" is required.');

  try {
    const provider = await loadActiveUpstreamProviderBySlug(getDb(), slug);
    if (!provider) return apiError(404, 'not_found', `Provider "${slug}" not found.`);
    const firstKey = provider.keys[0];
    if (!firstKey) {
      return apiError(400, 'no_keys', `Add at least one enabled API key to "${slug}" before discovering models.`);
    }

    const result = await discoverUpstreamModels({
      slug: provider.slug,
      kind: provider.kind,
      baseUrl: provider.baseUrl,
      apiKey: firstKey.key,
    });
    return privateJson({ ...result, providerSlug: provider.slug });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
