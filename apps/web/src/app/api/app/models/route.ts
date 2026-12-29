import { isHiddenFromPicker } from '@vigas/core';
import { getModels } from '@/lib/data';
import { publicJson } from '@/lib/http';

export async function GET() {
  // `:free` duplicates of the bonus models are switched off; the bonus models replace them.
  const items = (await getModels()).filter((m) => !isHiddenFromPicker(m.id));
  const preferredFree =
    items.find((m) => m.id === 'google/gemini-4-hydrogen') ??
    items.find((m) => m.isFree || (m.inputPerMillionMicros === 0 && m.outputPerMillionMicros === 0)) ??
    items[0] ??
    null;
  return publicJson({
    items,
    defaultModel: preferredFree?.id ?? null,
    updatedAt: new Date().toISOString(),
  });
}
