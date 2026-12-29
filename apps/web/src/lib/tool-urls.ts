/** Tool pages have their own address per language (`/tools…`, `/fa/tools…`) so both can be indexed. */
export function toolsHref(lang: 'en' | 'fa', path = ''): string {
  return `${lang === 'fa' ? '/fa' : ''}/tools${path}`;
}

/** hreflang pair of one tool page, from the path below `/tools`. */
export function toolAlternates(path = ''): Record<string, string> {
  return { en: toolsHref('en', path), fa: toolsHref('fa', path), 'x-default': toolsHref('en', path) };
}
