import { SiteHeader } from '@/components/site-header';
import { ChatWorkspace } from './chat-workspace';

export function ChatPageView({ lang = 'en' }: { lang?: 'en' | 'fa' }) {
  const isFa = lang === 'fa';
  const body = (
    <div className="vchat-page">
      <SiteHeader active="chat" ticker={false} lang={lang} />
      <main id="main" className="vchat-host">
        <ChatWorkspace lang={lang} />
      </main>
    </div>
  );

  if (isFa) {
    return (
      <div dir="rtl" lang="fa" className="fa-ui">
        {body}
      </div>
    );
  }
  return body;
}
