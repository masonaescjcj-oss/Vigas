import type { Metadata } from 'next';
import { TgShopApp } from '@/components/shop/tg-shop-app';

export const metadata: Metadata = {
  title: 'ویگاس استور — فروشگاه تلگرامی هوش مصنوعی و اعتبار API',
  description: 'خرید فوری اشتراک ChatGPT Plus، Claude Pro، Gemini، Cursor، تلگرام پریمیوم، استارز و شارژ اعتبار API ویگاس با پرداخت تومانی و دلاری.',
  robots: { index: false, follow: false },
};

export default function TelegramShopPage() {
  return <TgShopApp />;
}
