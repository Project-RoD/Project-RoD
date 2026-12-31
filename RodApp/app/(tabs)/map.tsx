import { ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Button } from '../../components/Button';
import { Floating, Sky } from '../../components/Sky';
import { Star } from '../../components/Star';
import { useTexts } from '../../constants/texts';
import { colors, type } from '../../constants/theme';
import { DRAWN_MAP, fitMap, mapStars, NORTH_STAR, RINGS } from '../../utils/map_stars';
import { useCalm } from '../../utils/use_calm';

/** Kart, until the quests are ready. */
export default function MapScreen() {
  const texts = useTexts().map;
  const [area, setArea] = useState(DRAWN_MAP);
  return (
    <View style={styles.screen}>
      <Sky brightness={0.7} clearBottom={324} />
      <View
        style={styles.stars}
        onLayout={(e) => setArea(e.nativeEvent.layout)}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <Floating move={8} style={StyleSheet.absoluteFill}>
          <StarField area={area} />
        </Floating>
      </View>
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={[type.screenTitle, styles.title]}>{texts.title}</Text>
        <Text style={[type.body, styles.text]}>{texts.text}</Text>
      </View>
      <Button second text={texts.talk} onPress={() => router.navigate('/talk')} style={styles.button} />
    </View>
  );
}

function StarField({ area }: { area: typeof DRAWN_MAP }) {
  const { scale, place } = fitMap(area);
  return (
    <>
      {RINGS.map((radius) => {
        const size = 2 * radius * scale + 1;
        return (
          <At key={radius} {...place(NORTH_STAR)}>
            <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]} />
          </At>
        );
      })}
      {mapStars.map((star) => (
        <At key={`${star.x} ${star.y}`} {...place(star)}>
          <Star core={1.7} color={colors.starLocked} />
          <WakingStar after={star.wakesAfter} />
        </At>
      ))}
      <At {...place(NORTH_STAR)}>
        <Star core={3.4} glow={40} />
      </At>
    </>
  );
}

// Puts the middle of something at x, y
function At({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <View style={[styles.at, { left: x, top: y }]}>{children}</View>;
}

// Lights up softly for about 3 seconds, then rests for 11
const wake = { '0%': { opacity: 0 }, '78%': { opacity: 0 }, '88%': { opacity: 0.9 }, '100%': { opacity: 0 } };

function WakingStar({ after }: { after: number }) {
  const calm = useCalm();
  const isFocused = useIsFocused();
  if (calm) return null;
  return (
    <Animated.View
      style={[styles.waking, {
        animationName: wake,
        animationDuration: '14s',
        animationDelay: `${after}s`,
        animationTimingFunction: 'ease-in-out',
        animationIterationCount: 'infinite',
        animationPlayState: isFocused ? 'running' : 'paused',
      }]}
    >
      <Star core={1.9} glow={13} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  stars: { flex: 1 },
  at: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: colors.mapRing },
  waking: { position: 'absolute', opacity: 0 },
  texts: { paddingHorizontal: 24, marginBottom: 34 },
  title: { color: colors.text, textAlign: 'center' },
  text: { color: colors.textSoft, textAlign: 'center', marginTop: 8 },
  button: { marginHorizontal: 24, marginBottom: 18 },
});
