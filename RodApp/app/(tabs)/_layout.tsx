import { ComponentProps, useState, useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { AppState, Image, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { DeviceEventEmitter } from 'react-native';
import { Menu } from '../../components/Menu';
import { ENDPOINTS } from '../../constants/config';
import { getOrCreateUserId } from '../../utils/user_manager';

// Helper Components for the Header
function StreakCounter() {
  const [streak, setStreak] = useState(0);

  const fetchStreak = async () => {
    try {
      const userData = await getOrCreateUserId();
      // Handle object vs string safely
      const id = typeof userData === 'object' ? userData.id : userData;
      
      const res = await fetch(`${ENDPOINTS.USER_STREAK}/${id}`);
      const data = await res.json();
      setStreak(data.streak || 0);
    } catch (e) {
      console.log("Streak fetch failed", e);
    }
  };

  useEffect(() => {
    // 1. Fetch immediately on load
    fetchStreak();

    // 2. Listen for the "Radio Signal" from Chat Screen
    const subscription = DeviceEventEmitter.addListener('streakUpdate', () => {
      console.log("Event received: Updating streak...");
      fetchStreak();
    });

    // 3. Fetch again when the user comes back to the app, because it may be another day
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') fetchStreak();
    });

    // 4. Cleanup: Turn off the radio when this component dies
    return () => {
      subscription.remove();
      appState.remove();
    };
  }, []);

  return (
    <View style={styles.headerLeftContainer}>
      <Image
        source={require('../../assets/icons/fire_icon.png')}
        style={styles.headerIcon}
      />
      <Text style={styles.headerText}>{streak} Days</Text>
    </View>
  );
}

function ProfileIcon() {
  const router = useRouter();
  return (
    <View style={styles.headerRightContainer}>
      <TouchableOpacity onPress={() => router.navigate('/you')}>
        <Image
          source={require('../../assets/icons/profile_icon.png')}
          style={styles.profileIcon}
        />
      </TouchableOpacity>
    </View>
  );
}

// The old screens have a white bar at the top. It goes away as each screen gets its new look.
const centeredHeader: ComponentProps<typeof Tabs.Screen>['options'] = {
  headerLeftContainerStyle: { flexBasis: 110, justifyContent: 'flex-start' },
  headerRightContainerStyle: { flexBasis: 110, justifyContent: 'flex-end' },
  headerTitleContainerStyle: { flex: 20, alignItems: 'center' },
};
const streakAndProfile = { headerLeft: () => <StreakCounter />, headerRight: () => <ProfileIcon /> };

// The Main Layout
export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <Menu {...props} />} backBehavior="history">
      <Tabs.Screen name="index" options={{ title: '', ...centeredHeader, ...streakAndProfile }} />
      <Tabs.Screen name="map" options={{ headerShown: false }} />
      <Tabs.Screen name="media" options={{ headerShown: false }} />
      <Tabs.Screen name="games" options={{ title: 'Game Hub', ...centeredHeader, ...streakAndProfile }} />
      <Tabs.Screen name="you" options={{ headerShown: false }} />
      {/* Not in the menu. chat.tsx adds the buttons in the header */}
      <Tabs.Screen name="chat" options={{ title: 'RoD Chat', ...centeredHeader }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerLeftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 15,
    marginBottom: 3,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginRight: 15,
  },
  headerIcon: {
    width: 32,
    height: 32,
  },
  headerText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 5,
    marginTop: 5,
  },
  profileIcon: {
    width: 30,
    height: 30,
    tintColor: 'black',
  },
});