import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, type } from '../constants/theme';
import { Star } from './Star';

export const LEVELS = ['A1', 'A2', 'B1'] as const;
export type LevelTexts = Record<(typeof LEVELS)[number], string>;

type LevelListProps = {
  /** What each level means */
  texts: LevelTexts;
  chosen: string | null | undefined;
  onChoose: (level: string) => void;
};

/** The levels to choose from. The star of the one you choose lights up. */
export function LevelList({ texts, chosen, onChoose }: LevelListProps) {
  return (
    <View accessibilityRole="radiogroup">
      {LEVELS.map((level) => {
        const isChosen = level === chosen;
        return (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            accessibilityLabel={`${level}. ${texts[level]}`}
            onPress={() => onChoose(level)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.star}>
              <Star core={1.7} color={colors.starLocked} />
              <Animated.View
                style={[styles.light, { opacity: isChosen ? 1 : 0, transitionProperty: 'opacity', transitionDuration: '0.5s' }]}
              >
                <Star core={2.6} glow={24} />
              </Animated.View>
            </View>
            <View style={styles.words}>
              <Text style={[type.level, isChosen || !chosen ? styles.text : styles.quiet]}>{level}</Text>
              <Text style={[type.about, styles.about]}>{texts[level]}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 18, paddingVertical: 18,
    borderBottomWidth: 1, borderColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  light: { position: 'absolute' },
  words: { flex: 1 },
  text: { color: colors.text },
  quiet: { color: colors.textQuiet },
  about: { color: colors.textSoft, marginTop: 2 },
});
