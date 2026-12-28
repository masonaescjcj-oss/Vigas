import type { ToolCategory, ToolItem } from '@vigas/core';
import type { IconName } from '../ui';

export type Lang = 'en' | 'fa';

export const PRICING_FA: Record<string, string> = {
  Free: 'رایگان',
  Freemium: 'فریمیوم',
  Paid: 'پولی',
  free: 'رایگان',
  freemium: 'فریمیوم',
  paid: 'پولی',
};

export const CATEGORY_ICONS: Record<ToolCategory, IconName> = {
  Agents: 'cpu',
  Coding: 'code',
  Research: 'search',
  Image: 'image',
  Video: 'video',
  Audio: 'bars',
  Productivity: 'bolt',
};

export const faDigits = (value: string | number) => String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

export function toRoman(n: number): string {
  let rest = n;
  let out = '';
  for (const [value, glyph] of [
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as Array<[number, string]>) {
    while (rest >= value) {
      out += glyph;
      rest -= value;
    }
  }
  return out;
}

/** Pricing and Vigas API pills shown under a tool's name. */
export function ToolBadges({ tool, lang, pricing = true }: { tool: ToolItem; lang: Lang; pricing?: boolean }) {
  const isFa = lang === 'fa';
  return (
    <span className="vp-badges">
      {pricing && <span className={tool.pricing === 'Free' ? 'free' : undefined}>{isFa ? (PRICING_FA[tool.pricing] ?? tool.pricing) : tool.pricing}</span>}
      {tool.runsOnVigas && <span className="vigas">{isFa ? 'API ویگاس' : 'Vigas API'}</span>}
      {tool.isNew && <span className="fresh">{isFa ? 'جدید' : 'New'}</span>}
    </span>
  );
}
