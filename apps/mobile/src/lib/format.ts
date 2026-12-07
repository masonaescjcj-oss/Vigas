import { formatPricePerMillion, formatUsd, PROD_PROMO_PREFIXES, timeAgo } from '@vigas/core';

import { currentLang, tr } from '@/i18n';

/** "Claude Opus 5.5 (Max)" → "Claude Opus 5.5". */
export function baseModelName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '');
}

/** Compact label for pillars and the podium: "Claude Opus 5.5 (Max)" → "Opus 5.5". */
export function pillarName(name: string): string {
  return baseModelName(name).replace(/^Claude\s+/, '');
}

/** "12 MIN", "2 H", "NOW" — the news-river timestamp style. */
export function agoLabel(iso: string): string {
  return ago(iso).toUpperCase();
}

/** "12 min", "2 h", "now", in the app language. */
export function ago(iso: string): string {
  const v = timeAgo(iso);
  if (v === 'now') return tr('now');
  const [n, unit] = v.split(' ');
  return tr(`{n} ${unit}`, { n: n ?? '' });
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FA_WEEKDAY_LETTERS = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];

/** "Thursday · 5 Nov". */
export function dayLabel(d: Date = new Date()): string {
  return `${tr(WEEKDAYS[d.getDay()] ?? '')} · ${d.getDate()} ${tr(MONTHS[d.getMonth()] ?? '')}`;
}

/** "5 Nov". */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${tr(MONTHS[d.getMonth()] ?? '')}`;
}

/** One-letter weekday for usage bars ("M", "T", …). */
export function weekdayLetter(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '·';
  if (currentLang() === 'fa') return FA_WEEKDAY_LETTERS[d.getDay()] ?? '·';
  return (WEEKDAYS[d.getDay()] ?? '·').slice(0, 1);
}

export function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 5) return tr('Up late.');
  if (h < 12) return tr('Good morning.');
  if (h < 18) return tr('Good afternoon.');
  return tr('Good evening.');
}

export function pct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

export const usd = (micros: number) => formatUsd(micros);

export function usdFromDollars(dollars: number | null | undefined): string {
  if (dollars === null || dollars === undefined) return '—';
  return formatUsd(Math.round(dollars * 1_000_000));
}

export function intl(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Card headline: the clause before " — " or ". " when the title has a subtitle-like tail
 * ("Inference prices fell 38% this quarter. Here’s who…" → "Inference prices fell 38% this quarter").
 */
export function shortTitle(title: string): string {
  const m = /^(.{24,}?)(?: — |\. )(.{12,})$/.exec(title);
  return m ? m[1]! : title;
}

/** Splits an article title into its main clause and the part after an em dash (set in italic sand). */
export function splitTitle(title: string): [string, string | null] {
  const i = title.indexOf(' — ');
  if (i < 12) return [title, null];
  return [title.slice(0, i), title.slice(i + 3)];
}

/** Unique value for the `t` route param, so following the same link twice re-applies its params. */
export function navStamp(): string {
  return Date.now().toString(36);
}

/** "$0.27" per 1M tokens (or "Free"). */
export function perMillion(micros: number): string {
  return formatPricePerMillion(micros);
}

/** "$0.27 / $1.10" — input / output per 1M tokens. */
export function priceLine(m: { inputPerMillionMicros: number; outputPerMillionMicros: number }): string {
  if (m.inputPerMillionMicros === 0 && m.outputPerMillionMicros === 0) return tr('Free');
  return `${perMillion(m.inputPerMillionMicros)} / ${perMillion(m.outputPerMillionMicros)}`;
}

/** Context window label: 262144 → "256K", 1048576 → "1M". */
export function contextLabel(tokens: number): string {
  if (!tokens) return '—';
  if (tokens >= 1_000_000)
    return `${Number((tokens / 1_048_576).toFixed(1))
      .toString()
      .replace(/\.0$/, '')}M`;
  return `${Math.round(tokens / 1024)}K`;
}

const ROMAN: [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** Roman numeral for leaderboard places (1–39). */
export function roman(n: number): string {
  let out = '';
  let left = Math.max(1, Math.floor(n));
  for (const [v, s] of ROMAN) {
    while (left >= v) {
      out += s;
      left -= v;
    }
  }
  return out;
}

/** True when the welcome (promo) credit may be spent on this model (see `packages/core/src/promo.ts`). */
export function welcomeCreditWorks(modelId: string): boolean {
  return PROD_PROMO_PREFIXES.some((p) => modelId.startsWith(p));
}
