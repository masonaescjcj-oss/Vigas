'use client';

import { useEffect } from 'react';

/**
 * Toggles `data-scrolled="true"` on `.site-header` once the user scrolls past 10px.
 * At the top of the page the header stays seamlessly matched to `--vg-bg`; on scroll
 * it smoothly elevates into frosted glass with a crisp bottom hairline.
 */
export function HeaderScrollObserver() {
  useEffect(() => {
    const sync = () => {
      const scrolled = window.scrollY > 10;
      const headers = document.querySelectorAll<HTMLElement>('header.site-header');
      headers.forEach((h) => {
        if (scrolled) h.dataset.scrolled = 'true';
        else delete h.dataset.scrolled;
      });
    };
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    return () => {
      window.removeEventListener('scroll', sync);
    };
  }, []);

  return null;
}
