import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { applyScheme, palettes, type ColorScheme, type Palette } from './palette';

export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeValue {
  /** The active palette. Read colors from here inside components (React Compiler tracks it). */
  colors: Palette;
  scheme: ColorScheme;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const STORE_KEY = 'vigas.theme';

const ThemeContext = createContext<ThemeValue>({
  colors: palettes.dark,
  scheme: 'dark',
  mode: 'system',
  setMode: () => undefined,
});

function isMode(v: unknown): v is ThemeMode {
  return v === 'system' || v === 'light' || v === 'dark';
}

const noopSubscribe = () => () => undefined;
const clientSnapshot = () => true;
const serverSnapshot = () => Platform.OS !== 'web';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  // Web is server-rendered without knowing the visitor's scheme: render dark first so hydration
  // matches the server HTML, then follow the system once mounted.
  const mounted = useSyncExternalStore(noopSubscribe, clientSnapshot, serverSnapshot);
  const system = mounted ? systemScheme : 'dark';

  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(STORE_KEY)
      .then((v) => {
        if (alive && isMode(v)) setModeState(v);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    SecureStore.setItemAsync(STORE_KEY, next).catch(() => undefined);
  }, []);

  const scheme: ColorScheme = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  // Keep the live `colors` object in step before children render (default props read it).
  applyScheme(scheme);

  const value = useMemo<ThemeValue>(() => ({ colors: palettes[scheme], scheme, mode, setMode }), [scheme, mode, setMode]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  return use(ThemeContext);
}

/**
 * Theme-aware `StyleSheet.create`: the factory runs once per color scheme and the result is cached.
 *
 *   const useStyles = makeStyles((colors) => ({ card: { backgroundColor: colors.surface } }));
 *   const styles = useStyles();
 */
type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function makeStyles<S extends NamedStyles>(factory: (colors: Palette) => S & NamedStyles): () => Readonly<S> {
  const cache: Partial<Record<ColorScheme, Readonly<S>>> = {};
  return function useStyles() {
    const { scheme } = useTheme();
    let sheet = cache[scheme];
    if (!sheet) {
      sheet = StyleSheet.create(factory(palettes[scheme]));
      cache[scheme] = sheet;
    }
    return sheet;
  };
}
