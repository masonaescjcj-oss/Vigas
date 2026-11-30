import Script from 'next/script';
import type { ReactNode } from 'react';

/** Dedicated Telegram Mini App route group — no marketing SiteHeader/SiteFooter or site MobileBottomNav. */
export default function TelegramMiniAppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      {children}
    </>
  );
}
