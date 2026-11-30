import type { Metadata } from 'next';
import { ChatPageView } from '@/components/chat/chat-page-view';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'چت هوش مصنوعی — مدل رایگان Gemini 4 Hydrogen و مدل‌های پیشتاز',
    description:
      'چت سریع و یکپارچه هوش مصنوعی در ویگاس با دسترسی رایگان به Gemini 4 Hydrogen و ۵ دلار اعتبار هدیه برای مدل‌های پیشتاز.',
    path: '/chat',
    locale: 'fa_IR',
  }),
  robots: { index: false, follow: false },
};

export default function FaChatPage() {
  return <ChatPageView lang="fa" />;
}
