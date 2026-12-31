import { useCallback, useEffect, useMemo, useState } from 'react';
import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SkyMotionProvider } from '../components/Sky';
import { API_BASE_URL } from '../constants/config';
import { colors, fontFiles } from '../constants/theme';
import { SkyMovesProvider } from '../utils/use_calm';
import { loadLastLevel } from '../utils/use_level';
import { StartContext } from '../utils/use_start';
import { getOrCreateUserId, levelIsChosen } from '../utils/user_manager';

// Only developers see this
function MissingServerAddress() {
  return (
    <View style={styles.missing}>
      <Text style={styles.missingTitle}>Server address is missing</Text>
      <Text style={styles.missingText}>
        Copy .env.example to .env in the RodApp folder, fill in EXPO_PUBLIC_API_URL,
        and restart with: npx expo start -c
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const [user, setUser] = useState<'loading' | 'new' | 'ready' | 'failed'>('loading');
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const fontReady = fontsLoaded || !!fontError; // Without the font, the app still works with the phone's own

  // Every screen needs the user ID, so load it before showing any of them
  const loadUser = useCallback(async () => {
    try {
      const [{ isNew }] = await Promise.all([getOrCreateUserId(), loadLastLevel()]);
      setUser(isNew ? 'new' : 'ready');
    } catch (e) {
      console.warn('Could not load the user ID', e);
      setUser('failed');
    }
  }, []);
  useEffect(() => { loadUser(); }, [loadUser]);

  const start = useMemo(() => ({
    tryAgain: loadUser,
    levelIsChosen: async () => {
      await levelIsChosen();
      setUser('ready');
    },
  }), [loadUser]);

  if (!API_BASE_URL) return <MissingServerAddress />;
  if (user === 'loading' || !fontReady) return null;

  // A new user picks a level before anything else, also if the app was closed in the middle of it
  const first = user === 'failed' ? 'start_failed' : user === 'new' ? 'welcome' : '(tabs)';
  return (
    <StartContext value={start}>
      <SkyMovesProvider>
        <SkyMotionProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.background } }}
          >
            <Stack.Protected guard={user === 'ready'} redirectTo={first}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="chat" />
              <Stack.Screen name="talk" />
              <Stack.Screen name="chats" />
              <Stack.Screen name="corrections" />
              <Stack.Screen name="ordle" />
              <Stack.Screen name="settings" />
              <Stack.Screen name="level" />
            </Stack.Protected>
            <Stack.Protected guard={user === 'new'} redirectTo={first}>
              <Stack.Screen name="welcome" />
            </Stack.Protected>
            <Stack.Protected guard={user === 'failed'} redirectTo={first}>
              <Stack.Screen name="start_failed" />
            </Stack.Protected>
          </Stack>
        </SkyMotionProvider>
      </SkyMovesProvider>
    </StartContext>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: 'center', padding: 30, backgroundColor: colors.background },
  missingTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 10, color: colors.text },
  missingText: { fontSize: 16, lineHeight: 24, color: colors.textSoft },
});
