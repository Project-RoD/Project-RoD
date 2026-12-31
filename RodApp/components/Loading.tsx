import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Star } from './Star';
import { useCalm } from '../utils/use_calm';

const twinkle = { '0%': { opacity: 0.18 }, '45%': { opacity: 1 }, '100%': { opacity: 0.18 } };

/** Three small stars that twinkle one after the other, while RoD thinks or something loads. */
export function TwinklingStars({ label }: { /** What we are waiting for, read aloud by screen readers */ label: string }) {
  const calm = useCalm();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={styles.stars}
    >
      {[0, 0.28, 0.56].map((delay) => (
        <Animated.View
          key={delay}
          style={[styles.star, calm ? styles.calm : {
            animationName: twinkle,
            animationDuration: '1.7s',
            animationDelay: `${delay}s`,
            animationTimingFunction: 'ease-in-out',
            animationIterationCount: 'infinite',
            animationFillMode: 'backwards', // Dim from the start, also while a star waits for its turn
          }]}
        >
          <Star core={1.9} glow={13} />
        </Animated.View>
      ))}
    </View>
  );
}

/** The twinkling stars in the middle of a screen. */
export function Loading({ label }: { label: string }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.middle]}>
      <TwinklingStars label={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row' },
  star: { marginHorizontal: -1 }, // The glows overlap a little, so the stars are 24 apart. Phones ignore a negative gap
  calm: { opacity: 0.7 },
  middle: { alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
});
