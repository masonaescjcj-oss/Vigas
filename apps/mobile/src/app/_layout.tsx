import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif/400Regular_Italic';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono/600SemiBold';
import { Vazirmatn_400Regular } from '@expo-google-fonts/vazirmatn/400Regular';
import { Vazirmatn_500Medium } from '@expo-google-fonts/vazirmatn/500Medium';
import { Vazirmatn_600SemiBold } from '@expo-google-fonts/vazirmatn/600SemiBold';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider as NavThemeProvider,
  useRootNavigationState,
  useSegments,
  type Theme,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppGate } from '@/components/app-gate';
import { DeleteAccountSheet } from '@/components/delete-account-sheet';
import { ReportSheet } from '@/components/report-sheet';
import { SignOutSheet } from '@/components/sign-out-sheet';
import { MenuDrawer } from '@/components/menu-drawer';
import { ToastHost } from '@/components/toast-host';
import { dirProps, I18nProvider, useI18n } from '@/i18n';
import { useAccountGate } from '@/lib/entry';
import { useLiveData } from '@/lib/live-data';
import { SessionProvider } from '@/lib/session';
import { palettes, ThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

// Browsers draw their own focus box around text fields; the app marks focus on the field's border.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent =
    'input:focus,input:focus-visible,textarea:focus,textarea:focus-visible{outline:none!important;box-shadow:none!important}';
  document.head.appendChild(style);
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    Vazirmatn_400Regular,
    Vazirmatn_500Medium,
    Vazirmatn_600SemiBold,
  });
  const ready = loaded || !!error;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: palettes.dark.bg }} />;

  return (
    <ThemeProvider>
      <I18nProvider>
        <SessionProvider>
          <ThemedApp />
        </SessionProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

function ThemedApp() {
  const { colors, scheme } = useTheme();
  const { dir } = useI18n();
  const gate = useAccountGate();
  useLiveData();
  const navTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: scheme === 'dark',
      colors: {
        ...base.colors,
        primary: colors.orange,
        background: colors.bg,
        card: colors.nav,
        text: colors.ink,
        border: colors.line,
        notification: colors.orange,
      },
    };
  }, [colors, scheme]);

  // Wait for the stored session so a signed-in user never sees the welcome screens flash by.
  if (!gate.ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* `direction` mirrors the whole layout at once when the language is Persian. */}
      <View {...dirProps(dir)} style={{ flex: 1, direction: dir }}>
        <AppGate>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: dir === 'rtl' ? 'ios_from_left' : 'ios_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
            <Stack.Screen name="news/[slug]" />
            <Stack.Screen name="models" />
            <Stack.Screen name="deals" />
            <Stack.Screen name="tools/index" />
            <Stack.Screen name="tools/[slug]" />
            <Stack.Screen
              name="sign-in"
              options={{
                animation: 'slide_from_bottom',
                presentation: 'modal',
              }}
            />
          </Stack>
          {gate.locked ? null : <MenuDrawer />}
          {gate.locked ? null : <SignOutSheet />}
          {gate.locked ? null : <DeleteAccountSheet />}
          {gate.locked ? null : <ReportSheet />}
          <AccountLock locked={gate.locked} />
        </AppGate>
        <ToastHost />
      </View>
    </NavThemeProvider>
  );
}

/**
 * While the app is locked (see useAccountGate) only the onboarding and sign-in screens may show:
 * any other route, the home screen included, is replaced by /onboarding and covered until then.
 * Once signed in, /onboarding sends the user into the app.
 */
function AccountLock({ locked }: { locked: boolean }) {
  const { colors } = useTheme();
  const segments = useSegments();
  const navReady = !!useRootNavigationState()?.key;
  const first = segments[0] as string | undefined;
  const allowed = first === 'onboarding' || first === 'sign-in';

  useEffect(() => {
    if (!navReady) return;
    if (locked && !allowed) router.replace('/onboarding');
    else if (!locked && first === 'onboarding') router.replace('/');
  }, [navReady, locked, allowed, first]);

  if (!locked || allowed) return null;
  return <View pointerEvents="auto" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} />;
}
