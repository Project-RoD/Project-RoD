import { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texts, useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { Icon, IconName } from './Icon';

type MenuProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// The screens in the menu, by file name. Other screens, such as the chat, are opened from these
const items: { screen: string; icon: IconName; text: keyof Texts['menu'] }[] = [
  { screen: 'index', icon: 'home', text: 'home' },
  { screen: 'map', icon: 'map', text: 'map' },
  { screen: 'media', icon: 'media', text: 'media' },
  { screen: 'games', icon: 'games', text: 'games' },
  { screen: 'you', icon: 'you', text: 'you' },
];

/** The menu at the bottom of the app. */
export function Menu({ state, navigateToTab }: Pick<MenuProps, 'state' | 'navigateToTab'>) {
  const texts = useTexts().menu;
  const { bottom } = useSafeAreaInsets();
  const openKey = state.routes[state.index].key;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={texts.label}
      style={[styles.menu, { height: 80 + bottom, paddingBottom: 14 + bottom }]}
    >
      {items.map(({ screen, icon, text }) => {
        const key = state.routes.find((route) => route.name === screen)?.key;
        if (!key) return null;
        const isOpen = key === openKey;
        const color = isOpen ? colors.text : colors.textQuiet;
        return (
          <Pressable
            key={screen}
            accessibilityRole="tab"
            aria-selected={isOpen}
            onPress={() => { if (!isOpen) navigateToTab(key); }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Icon name={icon} size={23} color={color} />
            <Text numberOfLines={1} style={[type.menu, { color }]}>{texts[text]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    backgroundColor: colors.menu,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pressed: { opacity: 0.7 },
});
