'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAdminHint } from '@/lib/client/admin-fetch';
import { useSignedInHint } from '@/lib/client/session';
import { LanguageSwitch } from './language-switch';
import { MenuIcon, type MenuIconName } from './premium/menu-icon';
import { ThemeToggle } from './theme-toggle';
import { Icon, LogoMark } from './ui';
import { toolsHref } from '@/lib/tool-urls';

export function MobileNav({
  active,
  nav,
  lang = 'en',
  altHref,
  compact = false,
}: {
  active: string;
  nav?: ReadonlyArray<readonly [string, string, string]>;
  lang?: 'en' | 'fa';
  altHref?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const signedIn = useSignedInHint();
  const isAdmin = useAdminHint();
  const isFa = lang === 'fa';

  const close = () => setOpen(false);
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    close();
    setQuery('');
    router.push(q ? `/models?q=${encodeURIComponent(q)}` : '/models');
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const app = (href: string, icon: MenuIconName, label: string) => (
    <Link href={href} className="vp-app" onClick={close}>
      <span className="tile">
        <MenuIcon name={icon} size={26} />
      </span>
      {label}
    </Link>
  );

  const currentLabel = active === 'home' ? 'Vigas' : (nav?.find(([id]) => id === active)?.[1] ?? '');

  return (
    <>
      {compact ? (
        <button
          type="button"
          className="adm-mhdr-menu"
          aria-expanded={open}
          aria-label={isFa ? 'باز کردن منو' : 'Open navigation menu'}
          onClick={() => setOpen(true)}
        >
          <Icon name="menu" size={18} />
        </button>
      ) : (
        <button
          type="button"
          className="hdr-menu hdr-menu-pill"
          aria-expanded={open}
          aria-label={isFa ? 'باز کردن منو' : 'Open navigation menu'}
          onClick={() => setOpen(true)}
        >
          <LogoMark size={20} />
          <span
            className={isFa ? 'fa-ui' : 'sf'}
            dir={isFa ? 'rtl' : 'ltr'}
            style={{
              fontSize: isFa ? 17 : 21,
              fontWeight: isFa ? 800 : undefined,
              lineHeight: 1,
              letterSpacing: isFa ? 0 : '-.01em',
            }}
          >
            {isFa ? 'ویگاس' : 'Vigas'}
          </span>
          {currentLabel && active !== 'home' && active !== 'none' && <span className="mn hdr-menu-cur">{currentLabel}</span>}
          <Icon name="chevDown" size={14} className="hdr-menu-chev" />
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`vg-sheet-scrim${isFa ? ' fa-ui' : ''}`}
            dir={isFa ? 'rtl' : 'ltr'}
            lang={lang}
            role="dialog"
            aria-modal="true"
            aria-label={isFa ? 'منوی ناوبری ویگاس' : 'Vigas navigation menu'}
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            <div className="vg-sheet">
              <div className="vg-sheet-handle" aria-hidden="true" />
              <div className="vg-sheet-head" style={{ paddingBottom: 14, borderBottom: '1px solid var(--vg-line)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    className="bg-signal-grad"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 999,
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 14,
                      fontWeight: 700,
                      color: '#fff',
                      flexShrink: 0,
                      boxShadow: '0 8px 22px rgba(255, 90, 31, .35)',
                    }}
                  >
                    {signedIn ? (isAdmin ? 'AD' : 'VG') : <Icon name="users" size={18} />}
                  </span>
                  <div>
                    <strong style={{ display: 'block', fontSize: 16, lineHeight: 1.25 }}>
                      {signedIn ? (isFa ? 'حساب کاربری ویگاس' : 'Vigas Account') : isFa ? 'خوش آمدید به ویگاس' : 'Welcome to Vigas'}
                    </strong>
                    <span className="mn" style={{ fontSize: 12, color: 'var(--vg-ink3)' }}>
                      {isAdmin ? 'Admin · vigas.app' : 'vigas.app'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="ib boxed"
                  aria-label={isFa ? 'بستن منو' : 'Close menu'}
                  onClick={close}
                >
                  <Icon name="x" size={16} />
                </button>
              </div>

              <form onSubmit={onSearch} role="search" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 42, padding: '0 14px', borderRadius: 999, background: 'var(--vg-surface)', border: '1px solid var(--vg-line2)' }}>
                <Icon name="search" size={16} style={{ color: 'var(--vg-ink3)' }} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isFa ? 'جستجوی مدل، ابزار یا تعرفه…' : 'Search models, tools, pricing…'}
                  aria-label={isFa ? 'جستجوی مدل‌ها' : 'Search models'}
                  style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', color: 'var(--vg-ink)', fontSize: 13.5 }}
                />
              </form>

              {isAdmin && (
                <div className="vg-sheet-sec">
                  <span className="lbl">{isFa ? 'پنل ادمین' : 'Admin Control Plane'}</span>
                  <div className="vp-apps">
                    {app('/admin/providers', 'key', isFa ? 'پروایدرها' : 'Providers')}
                    {app('/admin/app', 'phone', isFa ? 'اپ موبایل' : 'Mobile app')}
                    {app('/admin/models', 'models', isFa ? 'روتینگ' : 'Routing')}
                    {app('/admin/shop', 'store', isFa ? 'مدیریت فروشگاه' : 'Shop admin')}
                    {app('/admin/users', 'users', isFa ? 'کاربران' : 'Users')}
                    {app('/admin', 'news', isFa ? 'محتوا' : 'Content')}
                  </div>
                </div>
              )}

              <div className="vg-sheet-sec">
                <span className="lbl">{isFa ? 'بخش‌های اصلی' : 'Workspaces & Site'}</span>
                <div className="vp-apps">
                  {app('/chat', 'chat', isFa ? 'چت AI' : 'AI Chat')}
                  {app(signedIn ? '/dashboard#keys' : '/signin?next=/dashboard', 'key', isFa ? 'کلید API' : 'API Keys')}
                  {app('/models', 'models', isFa ? 'مدل‌ها' : 'Models')}
                  {app('/leaderboard', 'board', isFa ? 'بنچمارک' : 'Benchmarks')}
                  {app(toolsHref(lang), 'tools', isFa ? 'ابزارها' : 'AI Tools')}
                  {app(isFa ? '/news/fa' : '/news', 'news', isFa ? 'اخبار' : 'AI News')}
                  {app('/shop', 'store', isFa ? 'فروشگاه' : 'Store')}
                  {app(signedIn ? '/dashboard#credits' : '/signup?next=/dashboard', 'wallet', isFa ? 'کیف‌پول' : 'Wallet')}
                </div>
              </div>

              <div className="vg-sheet-controls">
                <LanguageSwitch variant="mobile" lang={lang} altHref={altHref} onNavigate={close} />
                <ThemeToggle variant="drawer" lang={lang} />
              </div>

              <div className="vg-sheet-foot">
                <Link
                  href={signedIn ? '/dashboard' : '/signin'}
                  className="btn gh"
                  style={{ flex: '1 1 0', minHeight: 46, fontSize: 14 }}
                  onClick={close}
                >
                  {signedIn ? (isFa ? 'داشبورد' : 'Dashboard') : isFa ? 'ورود' : 'Sign in'}
                </Link>
                <Link
                  href={signedIn ? '/dashboard#credits' : '/signup?next=/dashboard'}
                  className="btn key"
                  style={{ flex: '1 1 0', minHeight: 46, fontSize: 14 }}
                  onClick={close}
                >
                  {signedIn ? (isFa ? 'خرید اعتبار' : 'Buy credits') : isFa ? 'دریافت کلید API' : 'Get API key'}
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
