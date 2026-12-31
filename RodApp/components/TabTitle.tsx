import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type } from '../constants/theme';

/** How much further down everything starts on phones with a tall camera or clock area. */
export function useExtraTop() {
  const { top } = useSafeAreaInsets();
  return Math.max(0, top - 28);
}

/** The name of a screen in the menu, at the top left. */
export function TabTitle({ title }: { title: string }) {
  const extraTop = useExtraTop();
  return (
    <Text accessibilityRole="header" style={[type.tabTitle, styles.title, { marginTop: 34 + extraTop }]}>{title}</Text>
  );
}

const styles = StyleSheet.create({
  title: { marginHorizontal: 24, color: colors.text },
});
