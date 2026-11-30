import { AUTO_MODEL_ID } from '@vigas/core';
import { getModels } from '@/lib/data';
import { perTokenUsdString, V1_CORS_HEADERS, v1Options } from '@/lib/v1-api';

export function OPTIONS() {
  return v1Options();
}

/** OpenAI-compatible public models list (`GET /v1/models` and `GET /api/v1/models`). */
export async function GET() {
  const models = await getModels();
  const data = models.map((m) => ({
    id: m.id,
    object: 'model',
    created: 1_762_300_000,
    owned_by: m.org.toLowerCase(),
    name: m.name,
    context_length: m.contextLength,
    tags: m.tags,
    is_free: Boolean(m.isFree || (m.inputPerMillionMicros === 0 && m.outputPerMillionMicros === 0)),
    ...(m.description ? { description: m.description } : {}),
    pricing: {
      prompt: perTokenUsdString(m.inputPerMillionMicros),
      completion: perTokenUsdString(m.outputPerMillionMicros),
    },
  }));

  data.unshift({
    id: AUTO_MODEL_ID,
    object: 'model',
    created: 1_762_300_000,
    owned_by: 'vigas',
    name: 'Vigas Auto Router',
    context_length: Math.max(...models.filter((m) => m.auto).map((m) => m.contextLength), 1_000_000),
    tags: [],
    is_free: false,
    description: 'Automatically routes to the best available model by quality, price, or latency.',
    pricing: { prompt: 'variable', completion: 'variable' },
  });

  return Response.json(
    { object: 'list', data },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        ...V1_CORS_HEADERS,
      },
    },
  );
}
