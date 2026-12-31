import { Tabs } from 'expo-router';
import { Menu } from '../../components/Menu';
import { NewsProvider } from '../../utils/use_news';

/** The five screens in the menu. */
export default function TabLayout() {
  return (
    <NewsProvider>
      <Tabs tabBar={(props) => <Menu {...props} />} backBehavior="history" screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="map" />
        <Tabs.Screen name="media" />
        <Tabs.Screen name="games" />
        <Tabs.Screen name="you" />
      </Tabs>
    </NewsProvider>
  );
}
