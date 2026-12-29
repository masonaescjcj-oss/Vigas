import { ToolsIndexView } from '@/components/tools/tools-views';
import { pageMetadata } from '@/lib/seo';
import { toolAlternates } from '@/lib/tool-urls';

export const metadata = pageMetadata({
  title: 'بهترین ابزارهای هوش مصنوعی ۲۰۲۶ — معرفی و مقایسه',
  description:
    'کشف و مقایسه ایجنت‌های کدنویسی، دستیارهای پژوهش، استودیوهای تصویر، مولدهای ویدیو و ابزارهای صوت و بهره‌وری هوش مصنوعی در ویگاس با رأی توسعه‌دهندگان.',
  path: '/fa/tools',
  locale: 'fa_IR',
  alternatesLanguages: toolAlternates(),
});

export default function FaToolsPage() {
  return <ToolsIndexView lang="fa" />;
}
