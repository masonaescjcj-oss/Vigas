import type { ToolItem } from '@vigas/core';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { api, errorMessage, isUnauthorized, withTimeout } from './api';
import { fallbackTools } from './fallback';
import { haptics } from './haptics';
import { mutate, useRemote } from './remote';
import { useSession } from './session';
import { toast } from './toast';

export const TOOLS_KEY = 'tools';

type ToolsData = { items: ToolItem[] };

/** The tools directory, most voted first. Shared by Explore, /tools and /tools/[slug]. */
export function useTools() {
  return useRemote<ToolsData>(TOOLS_KEY, () => api.tools({ sort: 'votes' }), { fallback: fallbackTools });
}

function patch(slug: string, next: { voted: boolean; votes: number }) {
  mutate<ToolsData>(TOOLS_KEY, (prev) =>
    prev ? { ...prev, items: prev.items.map((t) => (t.slug === slug ? { ...t, voted: next.voted, votes: next.votes } : t)) } : prev,
  );
}

/** Optimistic upvote toggle that every screen showing the tool sees at once. */
export function useToolVote(): (tool: ToolItem) => Promise<void> {
  const { token, expire } = useSession();
  return async (tool) => {
    if (!token) {
      router.push('/sign-in');
      return;
    }
    const before = { voted: !!tool.voted, votes: tool.votes };
    haptics.tap();
    patch(tool.slug, { voted: !before.voted, votes: before.votes + (before.voted ? -1 : 1) });
    try {
      patch(tool.slug, await withTimeout(api.voteTool(tool.slug)));
    } catch (e) {
      patch(tool.slug, before);
      haptics.error();
      toast(errorMessage(e), 'error');
      if (isUnauthorized(e)) expire();
    }
  };
}

/** Opens a tool's website in the in-app browser, falling back to the system browser. */
export async function visitTool(tool: ToolItem, toolbarColor: string, controlsColor: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(tool.url, { toolbarColor, controlsColor });
  } catch {
    await Linking.openURL(tool.url).catch(() => toast('Couldn’t open the link.', 'error'));
  }
}

export function toolHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}
