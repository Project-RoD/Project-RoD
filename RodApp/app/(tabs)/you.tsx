import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { DayDots } from '../../components/DayDots';
import { Row } from '../../components/Row';
import { Floating, Sky } from '../../components/Sky';
import { Star } from '../../components/Star';
import { TabTitle } from '../../components/TabTitle';
import { At, WakingStar } from '../../components/WakingStar';
import { useTexts } from '../../constants/texts';
import { colors, type } from '../../constants/theme';
import { useLevel } from '../../utils/use_level';
import { useStreak } from '../../utils/use_streak';

/** Deg: your level, your days in a row, and the way to your corrections, chats and settings. */
export default function YouScreen() {
  const { menu, you: texts, corrections, chats, settings } = useTexts();
  const level = useLevel();
  const streak = useStreak();
  return (
    <View style={styles.screen}>
      <Sky brightness={0.55} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        <TabTitle title={menu.you} />
        <View style={styles.shape}>
          <Floating move={7} style={StyleSheet.absoluteFill}>
            <Pentagon />
          </Floating>
          {level && (
            <Floating move={12} style={styles.level}>
              <Text style={[type.yourLevel, styles.text]}>{level}</Text>
              <Text style={[type.label, styles.soft]}>{texts.yourLevel}</Text>
            </Floating>
          )}
        </View>
        <Text style={[type.body, styles.soon]}>{texts.soon}</Text>
        <View style={styles.list}>
          <Row title={texts.daysInARow} height={58} line="above">
            {streak !== null && (
              <>
                <DayDots days={streak} />
                {/* A screen reader already gets the number from the dots */}
                <Text aria-hidden importantForAccessibility="no" style={[type.about, styles.soft]}>{streak}</Text>
              </>
            )}
          </Row>
          <Row title={corrections.title} height={58} line="above" arrow onPress={() => router.navigate('/corrections')} />
          <Row title={chats.title} height={58} line="above" arrow onPress={() => router.navigate('/chats')} />
          <Row title={settings.title} height={58} line="above" arrow onPress={() => router.navigate('/settings')} />
        </View>
      </ScrollView>
    </View>
  );
}

// The corners and lines as drawn, inside a box with this size
const BOX = { width: 260, height: 260 };
const MIDDLE = { x: 130, y: 138 };
const CORNERS = [{ x: 130, y: 16 }, { x: 246, y: 100.3 }, { x: 201.7, y: 236.7 }, { x: 58.3, y: 236.7 }, { x: 14, y: 100.3 }];
const wake = { '0%': { opacity: 0 }, '60%': { opacity: 0 }, '78%': { opacity: 0.95 }, '100%': { opacity: 0 } };

function lineThrough(size: number) {
  const corners = CORNERS.map(({ x, y }) => `${MIDDLE.x + (x - MIDDLE.x) * size} ${MIDDLE.y + (y - MIDDLE.y) * size}`);
  return `M${corners.join('L')}Z`;
}

/** The shape around your level. Empty until the quests are ready. */
function Pentagon() {
  return (
    <View style={StyleSheet.absoluteFill} aria-hidden importantForAccessibility="no-hide-descendants">
      <At {...MIDDLE}><View style={styles.glow}><Star core={0} glow={120} /></View></At>
      <Svg {...BOX}>
        <Path d={lineThrough(1)} stroke={colors.shape} strokeOpacity={0.16} fill="none" />
        <Path d={lineThrough(0.72)} stroke={colors.shape} strokeOpacity={0.08} fill="none" />
        <Path d={lineThrough(0.44)} stroke={colors.shape} strokeOpacity={0.08} fill="none" />
      </Svg>
      {CORNERS.map((corner, i) => (
        <At key={i} {...corner}><WakingStar wake={wake} every={10.5} after={i * 2.1} /></At>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { paddingBottom: 24 },
  shape: { ...BOX, marginTop: 34, alignSelf: 'center' },
  glow: { opacity: 0.28 },
  level: { marginTop: 93, alignItems: 'center' },
  text: { color: colors.text },
  soft: { color: colors.textSoft },
  // As wide as the longest line may be, so the list below stays where it is
  soon: { color: colors.textSoft, textAlign: 'center', marginTop: 32, width: 240, alignSelf: 'center' },
  list: { marginTop: 34, marginHorizontal: 24, borderBottomWidth: 1, borderColor: colors.line },
});
