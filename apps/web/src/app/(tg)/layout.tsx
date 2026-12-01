import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Vigas Store · فروشگاه ویگاس',
  description: 'خرید فوری اشتراک‌های هوش مصنوعی، کلید API ویگاس، تلگرام پریمیوم، استارز و گیفت‌کارت در مینی‌اپ رسمی ویگاس.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0908' },
    { media: '(prefers-color-scheme: light)', color: '#f8f6f2' },
  ],
};

/** Dedicated Telegram Mini App route group — no marketing SiteHeader/SiteFooter or site MobileBottomNav. */
export default function TelegramMiniAppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      {children}
    </>
  );
}
