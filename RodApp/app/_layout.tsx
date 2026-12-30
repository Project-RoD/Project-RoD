import { useCallback, useEffect, useState } from 'react';
import { router, Stack, useRouter } from 'expo-router';
import { Image, Text, TouchableOpacity, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SkyMotionProvider } from '../components/Sky';
import { API_BASE_URL } from '../constants/config';
import { fontFiles } from '../constants/theme';
import { getOrCreateUserId } from '../utils/user_manager';

function ProfileIcon() {
  const router = useRouter();
  return (
    <TouchableOpacity onPress={() => router.push('/profile')}>
      <Image 
        source={require('../assets/icons/profile_icon.png')}
        style={styles.profileIcon}
      />
    </TouchableOpacity>
  );
}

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

function CouldNotLoadUser({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.missing}>
      <Text style={styles.missingTitle}>Something went wrong</Text>
      <Text style={styles.missingText}>RoD couldn&apos;t load your profile on this device.</Text>
      <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
        <Text style={styles.retryText}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function RootLayout() {
  const [userStatus, setUserStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [isNewUser, setIsNewUser] = useState(false);
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const fontReady = fontsLoaded || !!fontError; // Without the font, the app still works with the phone's own

  // Every screen needs the user ID, so load it before showing any of them
  const loadUser = useCallback(async () => {
    try {
      const { isNew } = await getOrCreateUserId();
      setIsNewUser(isNew);
      setUserStatus('ready');
    } catch (e) {
      console.error('Failed to load the user ID', e);
      setUserStatus('failed');
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  // Ask a new user for their level, but only once the screens below are there to open it in
  const askForLevel = isNewUser && userStatus === 'ready' && fontReady;
  useEffect(() => {
    if (!askForLevel) return;
    const timer = setTimeout(() => router.push('/level_select'), 500);
    return () => clearTimeout(timer);
  }, [askForLevel]);

  if (!API_BASE_URL) return <MissingServerAddress />;
  if (userStatus === 'loading') return null;
  if (!fontReady) return null;
  if (userStatus === 'failed') return <CouldNotLoadUser onRetry={loadUser} />;

  return (
    <SkyMotionProvider>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen 
          name="(tabs)" 
          options={{ headerShown: false }} 
        />
        <Stack.Screen
          name="level_select"
          options={{
            title: 'Select Level',
            presentation: 'modal',
            headerShown: false,
            gestureEnabled: false 
          }}
        />
        <Stack.Screen
          name="profile"
          options={{
            title: 'Profile',
            presentation: 'modal',
            headerRight: () => <ProfileIcon />,
          }}
        />
        <Stack.Screen
          name="history"
          options={{
            title: 'History',
            presentation: 'modal',
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="media" 
          options={{
            title: 'Media Hub',
            presentation: 'modal',
            headerShown: false,
          }}
        />
      </Stack>
    </SkyMotionProvider>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: 'center', padding: 30, backgroundColor: 'white' },
  missingTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 10 },
  missingText: { fontSize: 16, lineHeight: 24 },
  retryButton: { marginTop: 20, padding: 14, borderRadius: 10, backgroundColor: '#007AFF', alignItems: 'center' },
  retryText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  profileIcon: {
    width: 30,
    height: 30,
    marginRight: 1,
    tintColor: 'gray',
  }
});