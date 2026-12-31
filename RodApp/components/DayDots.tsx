import { StyleSheet, View } from 'react-native';
import { useTexts } from '../constants/texts';
import { colors } from '../constants/theme';
import { Star } from './Star';

/** Seven dots. One lights up for each day in a row, and after a week they all stay lit. */
export function DayDots({ days }: { days: number }) {
  const texts = useTexts();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={texts.home.daysInARow(days)} style={styles.dots}>
      {[1, 2, 3, 4, 5, 6, 7].map((day) => (
        <View key={day} style={styles.dot}>
          {day <= days ? <Star core={1.9} glow={13} /> : <Star core={1.7} color={colors.starLocked} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { width: 86, height: 24, paddingHorizontal: 2, flexDirection: 'row' },
  // Narrower than the glow, so the glows overlap
  dot: { width: 12, height: 24, alignItems: 'center', justifyContent: 'center' },
});
