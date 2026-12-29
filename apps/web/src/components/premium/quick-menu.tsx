import Link from 'next/link';
import { MenuIcon, type MenuIconName } from './menu-icon';

const ITEMS: Array<{ icon: MenuIconName; en: string; fa: string; href: string; faHref?: string }> = [
  { icon: 'chat', en: 'AI Chat', fa: 'چت', href: '/chat' },
  { icon: 'key', en: 'API Keys', fa: 'کلید API', href: '/dashboard#keys' },
  { icon: 'models', en: 'Models', fa: 'مدل‌ها', href: '/models' },
  { icon: 'board', en: 'Benchmarks', fa: 'بنچمارک', href: '/leaderboard' },
  { icon: 'tools', en: 'AI Tools', fa: 'ابزارها', href: '/tools', faHref: '/fa/tools' },
  { icon: 'news', en: 'AI News', fa: 'اخبار', href: '/news', faHref: '/news/fa' },
  { icon: 'store', en: 'Store', fa: 'فروشگاه', href: '/shop' },
  { icon: 'gift', en: '$5 Credit', fa: 'هدیه ۵ دلاری', href: '/signup?next=/dashboard' },
];

/** The phone home screen's icon menu: eight destinations in two rows. */
export function QuickMenu({ lang }: { lang: 'en' | 'fa' }) {
  const isFa = lang === 'fa';
  return (
    <nav className="vp-quick vp-wrap" aria-label={isFa ? 'دسترسی سریع' : 'Quick menu'}>
      {ITEMS.map((item) => (
        <Link key={item.icon} href={isFa ? (item.faHref ?? item.href) : item.href} className="vp-app">
          <span className="tile">
            <MenuIcon name={item.icon} size={28} />
          </span>
          {isFa ? item.fa : item.en}
        </Link>
      ))}
    </nav>
  );
}
