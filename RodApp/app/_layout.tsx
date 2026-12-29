import { Stack, useRouter } from 'expo-router';
import { Image, Text, TouchableOpacity, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { API_BASE_URL } from '../constants/config';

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

export default function RootLayout() {
  if (!API_BASE_URL) return <MissingServerAddress />;

  return (
    <>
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
    </>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: 'center', padding: 30, backgroundColor: 'white' },
  missingTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 10 },
  missingText: { fontSize: 16, lineHeight: 24 },
  profileIcon: {
    width: 30,
    height: 30,
    marginRight: 1,
    tintColor: 'gray',
  }
});