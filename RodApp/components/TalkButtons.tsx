import { ReactNode, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors } from '../constants/theme';
import { IconButton } from './Button';
import { Icon } from './Icon';

type TalkButtonsProps = {
  state: 'ready' | 'listening' | 'busy';
  /** It has been quiet for a while, so the light is dim */
  quiet: boolean;
  /** How strong the light is, from 0 to 1 */
  level: SharedValue<number>;
  onMic: () => void;
  onWrite: () => void;
  onLeave: () => void;
  onCancel: () => void;
};

/** The microphone and the two buttons next to it. While you talk, only a small light is left. */
export function TalkButtons({ state, quiet, level, onMic, onWrite, onLeave, onCancel }: TalkButtonsProps) {
  const texts = useTexts().talk;
  const ready = state === 'ready';
  const listening = state === 'listening';
  return (
    <View style={styles.row} pointerEvents="box-none">
      <Fading opacity={ready ? 1 : listening ? 0.45 : 0}>
        <IconButton
          icon="close"
          label={listening ? texts.cancel : texts.leave}
          look="dark"
          iconSize={22}
          onPress={listening ? onCancel : onLeave}
        />
      </Fading>
      <Mic state={state} quiet={quiet} level={level} onPress={onMic} />
      {/* On the right, where your finger already is if you came from the round button in Skriv */}
      <Fading opacity={ready ? 1 : 0}>
        <IconButton icon="keyboard" label={texts.write} look="dark" onPress={onWrite} />
      </Fading>
    </View>
  );
}

/** Something that fades away, and can't be tapped when it's gone. */
export function Fading({ opacity, duration = 0.6, children }: { opacity: number; duration?: number; children: ReactNode }) {
  const isGone = opacity === 0;
  return (
    <Animated.View
      pointerEvents={isGone ? 'none' : 'box-none'}
      aria-hidden={isGone}
      importantForAccessibility={isGone ? 'no-hide-descendants' : 'auto'}
      style={{ opacity, transitionProperty: 'opacity', transitionDuration: `${duration}s` }}
    >
      {children}
    </Animated.View>
  );
}

type MicProps = Pick<TalkButtonsProps, 'state' | 'quiet' | 'level'> & { onPress: () => void };

const SHRINK = { duration: 600, easing: Easing.bezier(0.2, 0.7, 0.2, 1) };
const GLOW_SIZE = 352; // At its strongest, before the microphone shrinks

function Mic({ state, quiet, level, onPress }: MicProps) {
  const texts = useTexts().talk;
  const listening = state === 'listening';
  const size = useSharedValue(1);
  const light = useSharedValue(0);
  useEffect(() => {
    size.set(withTiming(state === 'ready' ? 1 : listening ? 0.42 : 0.3, SHRINK));
    light.set(withTiming(listening ? 1 : 0, SHRINK));
  }, [state, listening, size, light]);

  const micStyle = useAnimatedStyle(() => ({ transform: [{ scale: size.get() + 0.07 * level.get() * light.get() }] }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: light.get() * (0.1 + 0.22 * level.get()),
    transform: [{ scale: (82 + 94 * level.get()) / (GLOW_SIZE / 2) }],
  }));

  // A finger starts the recording at once. A screen reader only sends a finished press
  const byFinger = useRef(false);
  return (
    <Animated.View
      style={[styles.mic, micStyle, {
        opacity: state === 'ready' ? 1 : !listening ? 0.35 : quiet ? 0.45 : 1,
        transitionProperty: 'opacity',
        transitionDuration: '0.8s',
      }]}
    >
      <Animated.View pointerEvents="none" style={[styles.glow, glowStyle]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={texts.speak}
        disabled={state === 'busy'}
        aria-hidden={state !== 'ready'}
        importantForAccessibility={state === 'ready' ? 'auto' : 'no-hide-descendants'}
        onPressIn={() => { byFinger.current = true; onPress(); }}
        onPress={() => {
          if (!byFinger.current) onPress();
          byFinger.current = false;
        }}
        style={styles.micButton}
      >
        <Fading opacity={state === 'ready' ? 1 : 0} duration={0.3}>
          <Icon name="mic" size={28} color={colors.buttonText} lineWidth={2} />
        </Fading>
      </Pressable>
    </Animated.View>
  );
}

const light = (opacity: number) => `rgba(${colors.micLight}, ${opacity})`;
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 40 },
  mic: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  micButton: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: colors.mic, alignItems: 'center', justifyContent: 'center',
  },
  glow: {
    position: 'absolute', left: 40 - GLOW_SIZE / 2, top: 40 - GLOW_SIZE / 2, width: GLOW_SIZE, height: GLOW_SIZE,
    // Fades the way a soft shadow does
    backgroundImage: `radial-gradient(50% 50% at 50% 50%, ${light(0.86)} 0%, ${light(0.8)} 20%, ${light(0.72)} 30%, `
      + `${light(0.6)} 40%, ${light(0.45)} 50%, ${light(0.3)} 60%, ${light(0.18)} 70%, ${light(0.1)} 80%, `
      + `${light(0.04)} 90%, ${light(0)} 100%)`,
  },
});
