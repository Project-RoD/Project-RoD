import { StyleSheet, View } from 'react-native';
import { colors } from '../constants/theme';

const GLOW = 'radial-gradient(50% 50% at 50% 50%, rgb(255, 255, 255) 0%, rgba(255, 255, 255, 0.8) 7%, '
  + 'rgba(243, 245, 255, 0.3) 16%, rgba(220, 228, 255, 0.08) 38%, rgba(220, 228, 255, 0) 100%)';

type StarProps = {
  /** From the middle to the edge of the white core */
  core: number;
  /** From the middle to where the glow ends. A locked star has none */
  glow?: number;
  color?: string;
};

/** A star that means something: a small core, and a soft glow around it. */
export function Star({ core, glow = 0, color = colors.star }: StarProps) {
  const size = 2 * Math.max(core, glow);
  return (
    <View style={[styles.star, { width: size, height: size }, glow > 0 && { backgroundImage: GLOW }]}>
      <View style={{ width: 2 * core, height: 2 * core, borderRadius: core, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  star: { alignItems: 'center', justifyContent: 'center' },
});
