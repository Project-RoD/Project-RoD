import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type } from '../constants/theme';
import { Floating } from './Sky';

type CalmMessageProps = {
  /** Short, and never the user's fault */
  title: string;
  /** One sentence about what to do, without technical words */
  text: string;
  /** On screens with the menu at the bottom */
  aboveMenu?: boolean;
  /** Usually one button */
  children: ReactNode;
};

/** For when a screen is empty or something went wrong. Fills the screen, with open sky above the words. */
export function CalmMessage({ title, text, aboveMenu = false, children }: CalmMessageProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.space, { paddingBottom: aboveMenu ? 20 : Math.max(28, bottom + 12) }]}>
      <Floating move={5} style={styles.words}>
        <Text accessibilityRole="header" textBreakStrategy="balanced" style={[type.newsHeadline, styles.title]}>
          {title}
        </Text>
        <Text style={[type.body, styles.text]}>{text}</Text>
      </Floating>
      <View style={styles.buttons}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  space: { flex: 1, justifyContent: 'flex-end' },
  words: { marginHorizontal: 24, marginBottom: 24 },
  title: { color: colors.text },
  text: { color: colors.textSoft, marginTop: 10 },
  buttons: { marginHorizontal: 16, gap: 6 },
});
