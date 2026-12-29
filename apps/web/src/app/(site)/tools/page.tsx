import { ToolsIndexView } from '@/components/tools/tools-views';
import { pageMetadata } from '@/lib/seo';
import { toolAlternates } from '@/lib/tool-urls';

export const metadata = pageMetadata({
  title: 'Best AI Tools of 2026 — App Directory',
  description:
    'Discover 34 verified AI coding agents, research workspaces, workflow automations, image studios, video & voice tools ranked by builder upvotes on Vigas.',
  path: '/tools',
  alternatesLanguages: toolAlternates(),
});

export default function ToolsPage() {
  return <ToolsIndexView lang="en" />;
}
