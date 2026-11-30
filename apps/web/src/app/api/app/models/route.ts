import { getModels } from '@/lib/data';
import { publicJson } from '@/lib/http';

export async function GET() {
  const items = await getModels();
  const preferredFree =
    items.find((m) => m.id === 'google/gemini-4-hydrogen:free') ??
    items.find((m) => m.isFree || (m.inputPerMillionMicros === 0 && m.outputPerMillionMicros === 0)) ??
    items[0] ??
    null;
  return publicJson({
    items,
    defaultModel: preferredFree?.id ?? null,
    updatedAt: new Date().toISOString(),
  });
}
