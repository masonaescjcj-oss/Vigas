import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nManager, Platform, type ViewProps } from 'react-native';

import { FA } from './fa';

/**
 * App languages. English is the default; Persian is opt-in from the menu. Strings are written in
 * English in the code and looked up in the Persian table, so a missing translation shows English.
 */
export type Lang = 'en' | 'fa';
export type Dir = 'ltr' | 'rtl';
export type TVars = Record<string, string | number>;
export type TFn = (text: string, vars?: TVars) => string;

export const LANGS: readonly { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'fa', label: 'فارسی' },
];

const STORE_KEY = 'vigas.lang';

function format(text: string, vars?: TVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

function makeT(lang: Lang): TFn {
  return (text, vars) => format(lang === 'fa' ? (FA[text] ?? text) : text, vars);
}

const T_EN = makeT('en');
const T_FA = makeT('fa');

let active: Lang = 'en';

/** Translate outside React (toasts, error messages). Components use `useI18n().t`. */
export function tr(text: string, vars?: TVars): string {
  return (active === 'fa' ? T_FA : T_EN)(text, vars);
}

export function currentLang(): Lang {
  return active;
}

/**
 * Props for a View that starts a new text direction. Native lays out `start`/`end` styles from the
 * `direction` style; react-native-web resolves them from the `dir` attribute's context instead.
 */
export function dirProps(dir: Dir): ViewProps {
  return Platform.OS === 'web' ? ({ dir } as ViewProps) : {};
}

/** True when the string holds Persian/Arabic letters (switches the font and drops letter spacing). */
export function hasRtlText(s: string): boolean {
  return /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/.test(s);
}

interface I18nValue {
  lang: Lang;
  dir: Dir;
  isRTL: boolean;
  t: TFn;
  setLang: (lang: Lang) => void;
}

const I18nContext = createContext<I18nValue>({ lang: 'en', dir: 'ltr', isRTL: false, t: T_EN, setLang: () => undefined });

function isLang(v: unknown): v is Lang {
  return v === 'en' || v === 'fa';
}

async function readStored(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(STORE_KEY) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(STORE_KEY);
}

function persist(lang: Lang) {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(STORE_KEY, lang);
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
    return;
  }
  void SecureStore.setItemAsync(STORE_KEY, lang).catch(() => undefined);
  // The root view flips at once through the `direction` style; native scroll views and system
  // gestures follow I18nManager, which takes effect from the next launch.
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(lang === 'fa');
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // Always English first (also on the web server render), then the saved choice.
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    let alive = true;
    readStored()
      .then((v) => {
        if (alive && isLang(v)) {
          active = v;
          setLangState(v);
          if (Platform.OS === 'web') persist(v);
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    active = next;
    setLangState(next);
    persist(next);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const isRTL = lang === 'fa';
    return { lang, dir: isRTL ? 'rtl' : 'ltr', isRTL, t: isRTL ? T_FA : T_EN, setLang };
  }, [lang, setLang]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nValue {
  return use(I18nContext);
}
