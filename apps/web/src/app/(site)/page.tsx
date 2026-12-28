import { HomeView } from '@/components/home/home-view';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Vigas — Fastest & lowest-cost AI API for every frontier model',
  absoluteTitle: true,
  description:
    'Fastest, lowest-cost OpenAI-compatible AI API for Claude, GPT, Gemini & DeepSeek — plus live model leaderboards, AI newsroom, and curated AI tools.',
  path: '/',
  alternatesLanguages: { en: '/', fa: '/fa', 'x-default': '/' },
});

export default function HomePage() {
  return <HomeView lang="en" />;
}
