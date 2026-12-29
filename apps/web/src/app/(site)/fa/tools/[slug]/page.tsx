import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolDetailPageView } from '@/components/tools/tools-views';
import { getToolBySlug, getTools } from '@/lib/data';
import { pageMetadata } from '@/lib/seo';
import { TOOL_CATEGORY_LABELS_FA } from '@/lib/seo-catalog';
import { toolAlternates, toolsHref } from '@/lib/tool-urls';
import { hasPersianText, localizeTool, toolNameFa } from '@/lib/tools-fa';
import { PRICING_FA } from '@/components/tools/tool-bits';

export const ensureStatic = 'navigation';
export const instant = false;

export async function generateStaticParams() {
  const tools = await getTools({ sort: 'votes' });
  return tools.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = await getToolBySlug(slug);
  if (!tool) return { title: 'ابزار یافت نشد', robots: { index: false, follow: false } };
  const tagline = localizeTool(tool, 'fa').tagline.replace(/\.$/, '');
  const catFa = TOOL_CATEGORY_LABELS_FA[tool.category] ?? tool.category;
  const pricingFa = PRICING_FA[tool.pricing] ?? tool.pricing;
  const nameFa = toolNameFa(tool.slug);
  const name = nameFa ? `${nameFa} (${tool.name})` : tool.name;
  const rawDesc = `${name}: ${tagline}. مدل قیمت: ${pricingFa}. امکانات، جایگزین‌ها و مقایسه با ابزارهای ${catFa} در ویگاس.`;
  const description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
  const path = `/${tool.slug}`;
  const translated = hasPersianText(tool.slug);
  return pageMetadata({
    title: `${name} چیست؟ قیمت و جایگزین‌ها`,
    description,
    // A tool without Persian text shows English, so it stays out of the Persian index.
    path: toolsHref(translated ? 'fa' : 'en', path),
    locale: 'fa_IR',
    noindex: !translated,
    ...(translated ? { alternatesLanguages: toolAlternates(path) } : {}),
    image: `/og/tool/${tool.slug}`,
    imageAlt: `نقد و بررسی ابزار ${name} در ویگاس`,
  });
}

export default async function FaToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug.length > 200 || !(await getToolBySlug(slug))) notFound();
  return <ToolDetailPageView slug={slug} lang="fa" />;
}
