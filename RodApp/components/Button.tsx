import { ColorValue, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, type } from '../constants/theme';
import { Icon, IconName } from './Icon';

type ButtonProps = {
  text: string;
  onPress: () => void;
  /** Dark instead of light, for when it isn't the main thing to do */
  second?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

type TextButtonProps = { text: string; onPress: () => void; style?: StyleProp<ViewStyle> };

/** The wide, round button. */
export function Button({ text, onPress, second = false, disabled = false, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, second && styles.second, style, pressed && styles.pressed, disabled && styles.disabled,
      ]}
    >
      <Text style={[type.button, styles.text, second && styles.secondText]}>{text}</Text>
    </Pressable>
  );
}

/** Only words, for the choice that matters less. */
export function TextButton({ text, onPress, style }: TextButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.textButton, style, pressed && styles.pressed]}
    >
      <Text style={[type.textButton, styles.textButtonText]}>{text}</Text>
    </Pressable>
  );
}

// plain: only the icon, as in the top bar. dark: next to the microphone. light: inside a text field
const looks = {
  plain: { size: 44, background: 'transparent', color: colors.textSoft, iconSize: 24, lineWidth: 1.6 },
  dark: { size: 52, background: colors.field, color: colors.textSoft, iconSize: 24, lineWidth: 1.8 },
  light: { size: 44, background: colors.button, color: colors.buttonText, iconSize: 22, lineWidth: 2.2 },
};

type IconButtonProps = {
  icon: IconName;
  /** What the button does, read aloud by screen readers */
  label: string;
  onPress: () => void;
  look?: keyof typeof looks;
  disabled?: boolean;
  color?: ColorValue;
  iconSize?: number;
};

/** A button with only an icon. */
export function IconButton({ icon, label, onPress, look = 'plain', disabled = false, color, iconSize }: IconButtonProps) {
  const { size, background, ...drawn } = looks[look];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={iconSize ?? drawn.iconSize} color={color ?? drawn.color} lineWidth={drawn.lineWidth} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54, // Grows if the phone is set to large text
    paddingHorizontal: 16,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.button,
  },
  second: { backgroundColor: colors.buttonSecond },
  text: { color: colors.buttonText, textAlign: 'center' },
  secondText: { color: colors.buttonSecondText },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textButtonText: { color: colors.textSoft, textAlign: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
});
