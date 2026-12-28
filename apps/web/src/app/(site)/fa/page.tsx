import { HomeView } from '@/components/home/home-view';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'ویگاس — سریع‌ترین API هوش مصنوعی، چت رایگان، لیدربورد و اخبار',
  absoluteTitle: true,
  description:
    'ویگاس؛ دسترسی یکپارچه به تمام مدل‌های برتر هوش مصنوعی با کمترین تعرفه مستقیم توکن، چت هوشمند رایگان، رده‌بندی زنده مدل‌ها، اخبار فارسی هوش مصنوعی و دایرکتوری ابزارها.',
  path: '/fa',
  locale: 'fa_IR',
  alternatesLanguages: { en: '/', fa: '/fa', 'x-default': '/' },
});

export default function PersianHomePage() {
  return <HomeView lang="fa" />;
}
