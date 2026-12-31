import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import Animated from 'react-native-reanimated';
import { colors } from '../constants/theme';
import { useCalm } from '../utils/use_calm';
import { Star } from './Star';

type WakingStarProps = {
  /** How it lights up and goes out again */
  wake: Record<string, { opacity: number }>;
  /** Seconds from one time to the next */
  every: number;
  /** Seconds before the first time */
  after: number;
};

/** A star that isn't lit yet, but softly wakes up now and then. */
export function WakingStar({ wake, every, after }: WakingStarProps) {
  const calm = useCalm();
  const isFocused = useIsFocused();
  return (
    <>
      <Star core={1.7} color={colors.starLocked} />
      {!calm && (
        <Animated.View
          style={[styles.waking, {
            animationName: wake,
            animationDuration: `${every}s`,
            animationDelay: `${after}s`,
            animationTimingFunction: 'ease-in-out',
            animationIterationCount: 'infinite',
            animationPlayState: isFocused ? 'running' : 'paused',
          }]}
        >
          <Star core={1.9} glow={13} />
        </Animated.View>
      )}
    </>
  );
}

/** Puts the middle of something at x, y. */
export function At({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <View style={[styles.at, { left: x, top: y }]}>{children}</View>;
}

const styles = StyleSheet.create({
  at: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  waking: { position: 'absolute', opacity: 0 },
});
