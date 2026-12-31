import { createContext, memo, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  SensorType, SharedValue, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { colors } from '../constants/theme';
import { DRAWN, layers, moveCloser, placeStars, Star, tiltFromGravity } from '../utils/sky';
import { useCalm } from '../utils/use_calm';

type Motion = { x: SharedValue<number>; y: SharedValue<number> };

const SkyMotion = createContext<(Motion & { watch: () => () => void }) | null>(null);

/**
 * Goes around the whole app, so the sky doesn't jump when you go to another screen.
 * The motion sensor is only on while a sky is showing, and never when the phone is set to reduce motion.
 */
export function SkyMotionProvider({ children }: { children: ReactNode }) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const calm = useCalm();
  const [watchers, setWatchers] = useState(0);

  const watch = useCallback(() => {
    setWatchers((n) => n + 1);
    return () => setWatchers((n) => n - 1);
  }, []);
  const motion = useMemo(() => ({ x, y, watch }), [x, y, watch]);

  return (
    <SkyMotion value={motion}>
      {children}
      {watchers > 0 && !calm && <FollowPhone x={x} y={y} />}
    </SkyMotion>
  );
}

// Follows the phone's tilt, with a very slow drift on top
function FollowPhone({ x, y }: Motion) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 16 }).sensor;
  useFrameCallback(({ timestamp, timeSincePreviousFrame }) => {
    const tilt = tiltFromGravity(gravity.get());
    const ms = timeSincePreviousFrame ?? 16;
    x.set(moveCloser(x.get(), tilt.x + Math.sin(timestamp / 4200) * 0.35, ms));
    y.set(moveCloser(y.get(), tilt.y + Math.cos(timestamp / 5300) * 0.35, ms));
  });
  return null;
}

/** How far the phone is tilted. On a screen you can't see it stands still, so it costs nothing. */
export function useTilt(): Motion {
  const motion = useContext(SkyMotion);
  if (!motion) throw new Error('The sky needs SkyMotionProvider around the app');
  const { x: phoneX, y: phoneY, watch } = motion;
  const isFocused = useIsFocused();
  useEffect(() => (isFocused ? watch() : undefined), [isFocused, watch]);

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useAnimatedReaction(
    () => (isFocused ? { x: phoneX.get(), y: phoneY.get() } : null),
    (now) => {
      if (!now) return;
      x.set(now.x);
      y.set(now.y);
    },
    [isFocused],
  );
  return { x, y };
}

type FloatingProps = {
  /** How far it moves when the phone is tilted. The nearest stars move 12 */
  move: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Something that moves with the sky. */
export function Floating({ move, style, children }: FloatingProps) {
  const { x, y } = useTilt();
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() * move }, { translateY: y.get() * move }],
  }));
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

type SkyProps = {
  /** 1 when talking, 0.3 to 0.5 on screens with lists */
  brightness?: number;
  /** Height of the text at the bottom of the screen. No bright stars there */
  clearBottom?: number;
  /** Drawn behind the stars, so SkyFade can hide it without hiding the stars. Can't be tapped */
  children?: ReactNode;
};

/**
 * The night sky. Put it first on a screen, behind everything else.
 * It also makes the clock and battery at the top of the phone light, but only while the screen is showing.
 */
export function Sky({ brightness = 1, clearBottom = 0, children }: SkyProps) {
  const { width, height } = useWindowDimensions();
  const isFocused = useIsFocused();
  const { x, y } = useTilt();

  const stars = useMemo(() => {
    const place = (name: keyof typeof layers) => placeStars(name, { width, height }, brightness, clearBottom);
    return { far: place('far'), middle: place('middle'), near: place('near') };
  }, [width, height, brightness, clearBottom]);

  const scale = Math.max(width / DRAWN.width, height / DRAWN.height);
  const haze = `rgba(196, 206, 230, ${0.055 * brightness})`;
  return (
    <View style={[StyleSheet.absoluteFill, styles.sky]} pointerEvents="none">
      {isFocused && <StatusBar style="light" />}
      <View
        aria-hidden
        style={[styles.haze, {
          left: -130 * scale, top: 270 * scale, width: 650 * scale, height: 170 * scale,
          backgroundImage: `radial-gradient(50% 50% at 50% 50%, ${haze}, rgba(196, 206, 230, 0))`,
        }]}
      />
      {children}
      <View style={StyleSheet.absoluteFill} aria-hidden>
        <MovingStars stars={stars.far} size={layers.far.size} move={layers.far.move} x={x} y={y} />
        <MovingStars stars={stars.middle} size={layers.middle.size} move={layers.middle.move} x={x} y={y} />
        <MovingStars stars={stars.near} size={layers.near.size} move={layers.near.move} x={x} y={y} />
      </View>
    </View>
  );
}

const FADE_STEPS = 12;

/**
 * Lets the words inside a Sky fade out near the top or the bottom of the screen. They are gone at "from", and fully visible
 * at "to". At the bottom, "from" is the lowest of the two.
 * It covers them with thin strips of the empty sky, because React Native can't make something fade out by itself.
 */
export function SkyFade({ from, to }: { from: number; to: number }) {
  const { width, height } = useWindowDimensions();
  // Whole numbers, or the words shine through between the strips
  const edge = (i: number) => Math.round(from + ((to - from) * i) / FADE_STEPS);
  const strips = [
    from < to ? { top: 0, height: edge(0), opacity: 1 } : { top: edge(0), bottom: 0, opacity: 1 },
    ...Array.from({ length: FADE_STEPS }, (_, i) => ({
      top: Math.min(edge(i), edge(i + 1)),
      height: Math.abs(edge(i + 1) - edge(i)),
      opacity: 1 - (i + 0.5) / FADE_STEPS,
    })),
  ];
  return strips.map((strip) => (
    <View
      key={strip.top}
      aria-hidden
      style={[styles.strip, strip, {
        // The same gradient as the whole sky, moved up to where the strip is
        backgroundImage: `radial-gradient(${1.2 * width}px ${0.6 * height}px at 50% ${-0.05 * height - strip.top}px, ${GRADIENT})`,
      }]}
    />
  ));
}

function MovingStars({ stars, size, move, x, y }: { stars: Star[]; size: number; move: number } & Motion) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() * move }, { translateY: y.get() * move }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Stars stars={stars} size={size} />
    </Animated.View>
  );
}

const Stars = memo(function Stars({ stars, size }: { stars: Star[]; size: number }) {
  return stars.map(({ left, top, color }) => (
    <View
      key={`${left} ${top}`}
      style={[styles.star, { left, top, width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}
    />
  ));
});

const GRADIENT = `${colors.backgroundTop} 0%, ${colors.backgroundMiddle} 48%, ${colors.background} 100%`;

const styles = StyleSheet.create({
  sky: {
    overflow: 'hidden',
    backgroundColor: colors.background,
    backgroundImage: `radial-gradient(120% 60% at 50% -5%, ${GRADIENT})`,
  },
  strip: { position: 'absolute', left: 0, right: 0, backgroundColor: colors.background },
  haze: { position: 'absolute', transform: [{ rotate: '-56deg' }] },
  star: { position: 'absolute' },
});
