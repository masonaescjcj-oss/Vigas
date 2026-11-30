import { ChatPageView } from '@/components/chat/chat-page-view';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'AI Chat — Gemini 4 Hydrogen Free & Frontier Models',
  description:
    'Fast, lightweight AI chat with free Gemini 4 Hydrogen (1M context) and $5.00 welcome credit across Claude, Gemini, and Vigas gateway models.',
  path: '/chat',
});

export default function ChatPage() {
  return <ChatPageView lang="en" />;
}
