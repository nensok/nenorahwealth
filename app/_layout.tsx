import { FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold, useFonts } from '@expo-google-fonts/familjen-grotesk';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { DialogHost } from '@/components/dialog-host';
import { Splash } from '@/components/splash';
import { Button, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { useAutoLock } from '@/lib/app/auto-lock';
import { space } from '@/lib/app/theme';
import { saveRawCopy } from '@/lib/export/backup';
import { useApp } from '@/stores/app';

SplashScreen.preventAutoHideAsync();
/** Long enough to read the name; opening the records is usually quicker than this. */
const SPLASH_MS = 900;

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold });
  const t = useTheme();
  const { status, error, settings, pinSet, unlocked, init } = useApp();
  const ready = (fonts || fontError) && status !== 'loading';
  useAutoLock();
  const [held, setHeld] = useState(true);
  useEffect(() => { const id = setTimeout(() => setHeld(false), SPLASH_MS); return () => clearTimeout(id); }, []);

  useEffect(() => { init(); }, [init]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg); }, [t.bg]);

  if (!ready || held) return <><StatusBar style="light" /><Splash onShown={() => { SplashScreen.hideAsync(); }} /></>;
  if (status === 'failed') {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, padding: space.xl, gap: space.l, justifyContent: 'center' }}>
        <Txt v="title">NoraWealth could not open your records</Txt>
        <Txt>Nothing has been deleted or changed. Save a copy of your records first, then try again.</Txt>
        <Txt v="small" tone="muted">{error}</Txt>
        <Button label="Save a copy of my records" onPress={() => saveRawCopy().catch((e) => tell('Could not save the copy', String(e)))} />
        <Button label="Try again" kind="quiet" onPress={init} />
        <DialogHost />
      </View>
    );
  }
  const setUp = settings.onboardingDone, unlockedNow = setUp && pinSet && unlocked, open = unlockedNow && settings.setupDone;
  return (
    <>
      <StatusBar style={open ? 'auto' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={open}>
          <Stack.Screen name="(tabs)" />
          {['plan-edit', 'transaction', 'limits', 'buckets', 'categories', 'recurring/index', 'recurring/[id]', 'cash', 'prices', 'holding/[id]', 'holding/edit', 'trade', 'goal/[id]', 'goal/edit', 'debt/[id]', 'debt/edit', 'debt/payment', 'debt/compare', 'reports', 'settings', 'backup', 'change-pin'].map((n) => <Stack.Screen key={n} name={n} />)}
        </Stack.Protected>
        <Stack.Protected guard={!setUp}><Stack.Screen name="(start)/welcome" /></Stack.Protected>
        <Stack.Protected guard={unlockedNow && !open}><Stack.Screen name="(start)/setup" /></Stack.Protected>
        <Stack.Protected guard={setUp && !unlockedNow}><Stack.Screen name="(start)/pin" /></Stack.Protected>
      </Stack>
      <DialogHost />
    </>
  );
}
