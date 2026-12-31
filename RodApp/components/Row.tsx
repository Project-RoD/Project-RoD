import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, type } from '../constants/theme';
import { Icon } from './Icon';
import { useCalm } from '../utils/use_calm';

type RowProps = {
  title: string;
  /** Small text on the right, such as a level */
  value?: string;
  /** Opens something. Without it, the row can't be tapped */
  onPress?: () => void;
  /** Only for a row that is a switch: if it's on */
  checked?: boolean;
  /** Shows a small arrow on the right */
  arrow?: boolean;
  /** Slightly heavier text, for headlines */
  strong?: boolean;
  /** Without the line */
  height?: number;
  /** Where the thin line is */
  line?: 'above' | 'below';
  /** Anything else on the right */
  children?: ReactNode;
};

/** One line in a list. */
export function Row({
  title, value, onPress, checked, arrow = false, strong = false, height = 56, line = 'below', children,
}: RowProps) {
  const look = [styles.row, { minHeight: height + 1 }, line === 'above' ? styles.lineAbove : styles.lineBelow];
  const content = (
    <>
      <Text style={[strong ? type.row : type.rowPlain, styles.title]}>{title}</Text>
      {value !== undefined && <Text style={[arrow ? type.rowPlain : type.label, styles.value]}>{value}</Text>}
      {children}
      {/* After a value, the arrow is as quiet as the value */}
      {arrow && (value === undefined
        ? <Icon name="forward" size={20} color={colors.textSoft} />
        : <Icon name="forward" size={18} color={colors.textQuiet} />)}
    </>
  );

  if (!onPress) return <View style={look}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'switch'}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

type SwitchRowProps = { title: string; on: boolean; onChange: (on: boolean) => void };

/** A row that turns something on or off. You can tap anywhere on it. */
export function SwitchRow({ title, on, onChange }: SwitchRowProps) {
  const calm = useCalm();
  const slide = { transitionDuration: calm ? 0 : 300 };
  return (
    <Row title={title} checked={on} onPress={() => onChange(!on)}>
      <View style={styles.switch}>
        <Animated.View
          style={[styles.track, slide, {
            transitionProperty: 'backgroundColor', backgroundColor: on ? colors.button : colors.switchOff,
          }]}
        >
          <Animated.View
            style={[styles.knob, slide, {
              transitionProperty: ['backgroundColor', 'transform'],
              backgroundColor: on ? colors.buttonText : colors.textSoft,
              transform: [{ translateX: on ? 22 : 0 }],
            }]}
          />
        </Animated.View>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineAbove: { borderTopWidth: 1, borderColor: colors.line },
  lineBelow: { borderBottomWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.7 },
  title: { flex: 1, color: colors.text },
  value: { color: colors.textQuiet },
  switch: { width: 56, height: 44, alignItems: 'center', justifyContent: 'center' },
  track: { width: 52, height: 30, padding: 3, borderRadius: 15 },
  knob: { width: 24, height: 24, borderRadius: 12 },
});
