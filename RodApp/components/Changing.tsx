import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

type ChangingProps = { isChanged: boolean; before: ReactNode; after: ReactNode };

/** Fades from one icon to another in the same place. */
export function Changing({ isChanged, before, after }: ChangingProps) {
  const fade = (shown: boolean) => ({
    opacity: shown ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: '0.3s' as const,
  });
  return (
    <View>
      <Animated.View style={fade(!isChanged)}>{before}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.middle, fade(isChanged)]}>{after}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
});
