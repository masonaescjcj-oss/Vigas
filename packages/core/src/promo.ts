/**
 * Welcome (promo) credit scope. Until an account makes its first top-up, its promo credit may only
 * be spent on models whose id starts with one of these prefixes. Shared by the gateway and the web
 * app so both enforce the same rule.
 */

/** Production default: the You.com models and the Gemini 4 Hydrogen free tier. */
export const PROD_PROMO_PREFIXES = ['you/', 'google/gemini-4-hydrogen'] as const;

/**
 * Parses `PROMO_ONLY_MODEL_PREFIXES`. Unset means the production default outside production (no
 * restriction) and the default inside it. `none`, `all`, `*` or an empty value turns the restriction off.
 */
export function parsePromoPrefixes(raw: string | undefined, isProd: boolean): string[] {
  if (raw === undefined) return isProd ? [...PROD_PROMO_PREFIXES] : [];
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === 'none' || trimmed === '*' || trimmed === 'all') return [];
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
