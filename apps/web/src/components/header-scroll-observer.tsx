'use client';

import { useEffect } from 'react';

/**
 * Globally toggles `data-scrolled="true"` on `<html>` once the page scrolls past 10px.
 * Every sticky header across the entire platform (`.site-header`, `.dash-mhdr`, `.adm-topbar`)
 * stays 100% seamlessly matched to `--vg-bg` at the top and smoothly transitions to frosted
 * glass with a crisp bottom hairline on scroll.
 */
export function HeaderScrollObserver() {
  useEffect(() => {
    const sync = () => {
      if (window.scrollY > 10) {
        document.documentElement.dataset.scrolled = 'true';
      } else {
        delete document.documentElement.dataset.scrolled;
      }
    };
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('popstate', sync);
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      window.removeEventListener('scroll', sync);
      window.removeEventListener('popstate', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  return null;
}
