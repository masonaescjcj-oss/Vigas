/** A bundled image (the number `require` returns) or a remote https URL. */
export type LogoSource = number | { uri: string };

/** Maker logos bundled with the app (same files as the website's /orgs). Keys are lower-case org names. */
const ORG_ICONS: Record<string, LogoSource> = {
  anthropic: require('../../assets/orgs/anthropic.png'),
  openai: require('../../assets/orgs/openai.png'),
  google: require('../../assets/orgs/google.png'),
  deepseek: require('../../assets/orgs/deepseek.png'),
  alibaba: require('../../assets/orgs/alibaba.png'),
  qwen: require('../../assets/orgs/alibaba.png'),
  meta: require('../../assets/orgs/meta.png'),
  nvidia: require('../../assets/orgs/nvidia.png'),
  xai: require('../../assets/orgs/xai.png'),
  moonshot: require('../../assets/orgs/moonshot.png'),
  xiaomi: require('../../assets/orgs/xiaomi.png'),
  'z.ai': require('../../assets/orgs/z-ai.png'),
  zai: require('../../assets/orgs/z-ai.png'),
  mistral: require('../../assets/orgs/mistral.png'),
  microsoft: require('../../assets/orgs/microsoft.png'),
  minimax: require('../../assets/orgs/minimax.png'),
  spacexai: require('../../assets/orgs/spacexai.png'),
};

/** Tool icons bundled with the app (the website's /tools/icons), by tool slug. */
const TOOL_ICONS: Record<string, LogoSource> = {
  aider: require('../../assets/tools/aider.png'),
  'bolt-new': require('../../assets/tools/bolt-new.png'),
  claude: require('../../assets/tools/claude.png'),
  'claude-code': require('../../assets/tools/claude-code.png'),
  cline: require('../../assets/tools/cline.png'),
  cursor: require('../../assets/tools/cursor.png'),
  deepseek: require('../../assets/tools/deepseek.png'),
  dify: require('../../assets/tools/dify.png'),
  elevenlabs: require('../../assets/tools/elevenlabs.png'),
  gamma: require('../../assets/tools/gamma.png'),
  'google-ai-studio': require('../../assets/tools/google-ai-studio.png'),
  goose: require('../../assets/tools/goose.png'),
  granola: require('../../assets/tools/granola.png'),
  heygen: require('../../assets/tools/heygen.png'),
  higgsfield: require('../../assets/tools/higgsfield.png'),
  huggingface: require('../../assets/tools/huggingface.png'),
  ideogram: require('../../assets/tools/ideogram.png'),
  'kilo-code': require('../../assets/tools/kilo-code.png'),
  'kling-ai': require('../../assets/tools/kling-ai.png'),
  lovable: require('../../assets/tools/lovable.png'),
  'luma-dream-machine': require('../../assets/tools/luma-dream-machine.png'),
  manus: require('../../assets/tools/manus.png'),
  midjourney: require('../../assets/tools/midjourney.png'),
  n8n: require('../../assets/tools/n8n.png'),
  notebooklm: require('../../assets/tools/notebooklm.png'),
  'notion-ai': require('../../assets/tools/notion-ai.png'),
  'open-webui': require('../../assets/tools/open-webui.png'),
  'openai-codex': require('../../assets/tools/openai-codex.png'),
  opencode: require('../../assets/tools/opencode.png'),
  perplexity: require('../../assets/tools/perplexity.png'),
  runway: require('../../assets/tools/runway.png'),
  suno: require('../../assets/tools/suno.png'),
  v0: require('../../assets/tools/v0.png'),
  windsurf: require('../../assets/tools/windsurf.png'),
};

export function orgIcon(org: string): LogoSource | null {
  return ORG_ICONS[org.trim().toLowerCase()] ?? null;
}

/** A tool's icon: the admin-set URL first, then the bundled file for known slugs. */
export function toolIcon(slug: string, iconUrl?: string): LogoSource | null {
  const url = iconUrl?.trim();
  if (url && /^https:\/\//.test(url) && !url.endsWith('.svg')) return { uri: url };
  return TOOL_ICONS[slug] ?? null;
}
