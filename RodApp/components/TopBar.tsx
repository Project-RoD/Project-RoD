import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { IconButton } from './Button';

type TopBarProps = {
  /** Usually a text */
  title?: ReactNode;
  onBack: () => void;
  /** The buttons on the right */
  children?: ReactNode;
};

/** The back button, the title and up to two buttons, at the top of a screen. */
export function TopBar({ title, onBack, children }: TopBarProps) {
  const texts = useTexts();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { marginTop: Math.max(28, top) }]}>
      <IconButton icon="back" label={texts.back} onPress={onBack} />
      <View style={styles.title}>
        {typeof title !== 'string' ? title : (
          <Text accessibilityRole="header" numberOfLines={1} style={[type.button, styles.titleText]}>{title}</Text>
        )}
      </View>
      <View style={styles.right}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 44, marginHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Always in the middle of the screen, no matter how many buttons there are
  title: { position: 'absolute', left: 88, right: 88, alignItems: 'center' },
  titleText: { color: colors.text },
  right: { flexDirection: 'row' },
});
