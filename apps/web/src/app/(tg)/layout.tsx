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

const TG_FULLSCREEN_BOOT = `
(function(){
  try {
    var tg = window.Telegram && window.Telegram.WebApp;
    if (!tg) return;
    tg.ready && tg.ready();
    tg.expand && tg.expand();
    tg.disableVerticalSwipes && tg.disableVerticalSwipes();
    tg.setHeaderColor && tg.setHeaderColor('#0a0908');
    tg.setBackgroundColor && tg.setBackgroundColor('#0a0908');
    tg.setBottomBarColor && tg.setBottomBarColor('#0a0908');
    if (typeof tg.requestFullscreen === 'function' && !tg.isFullscreen) {
      tg.requestFullscreen();
    }
    if (typeof tg.lockOrientation === 'function') {
      tg.lockOrientation();
    }
  } catch (e) {}
})();
`;

/** Dedicated Telegram Mini App route group — instant fullscreen boot, no marketing SiteHeader/SiteFooter. */
export default function TelegramMiniAppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      <Script id="tg-fullscreen-boot" strategy="afterInteractive">
        {TG_FULLSCREEN_BOOT}
      </Script>
      {children}
    </>
  );
}
