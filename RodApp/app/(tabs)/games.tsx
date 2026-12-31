import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../../components/Button';
import { Floating, Sky } from '../../components/Sky';
import { Star } from '../../components/Star';
import { TabTitle } from '../../components/TabTitle';
import { Texts, useTexts } from '../../constants/texts';
import { colors, type } from '../../constants/theme';
import { Game, isFinished, isSolved } from '../../utils/ordle';
import { useOrdle } from '../../utils/use_ordle';

/** Spill. Only Ordle for now. */
export default function GamesScreen() {
  const texts = useTexts();
  const { game } = useOrdle();
  const { about, status, button } = describe(game, texts.ordle);
  return (
    <View style={styles.screen}>
      <Sky brightness={0.8} clearBottom={300} />
      <TabTitle title={texts.menu.games} />
      <View style={styles.space} aria-hidden importantForAccessibility="no-hide-descendants">
        <Floating move={9}><StarBoard /></Floating>
      </View>
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={[type.gameTitle, styles.title]}>{texts.ordle.title}</Text>
        <Text style={[type.gameAbout, styles.about]}>{about}</Text>
        <Text style={[type.gameStatus, styles.status]}>{status}</Text>
        <Button text={button} onPress={() => router.navigate('/ordle')} />
      </View>
    </View>
  );
}

function describe(game: Game | null, texts: Texts['ordle']) {
  if (!game) return { about: texts.about, status: ' ', button: texts.start };
  if (isFinished(game)) {
    return {
      about: isSolved(game) ? texts.solved(game.guesses.length) : texts.lost(game.word.toLowerCase()),
      status: `${texts.tomorrow}.`,
      button: texts.seeBoard,
    };
  }
  const tries = game.guesses.length;
  return tries === 0
    ? { about: texts.about, status: `${texts.waiting}.`, button: texts.start }
    : { about: texts.about, status: `${texts.used(tries)} ${texts.today}`, button: texts.goOn };
}

// A game that is solved on the third row. It's always the same, and has nothing to do with today's word
const ROWS = [[1], [0, 3], [0, 1, 2, 3, 4]];

function StarBoard() {
  return ROWS.map((shining, row) => (
    <View key={row} style={styles.row}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={styles.place}>
          {row === 2 && i > 0 && <View style={styles.connection} />}
          {shining.includes(i) ? <Star core={2.85} glow={19.5} /> : <Star core={2.55} color={colors.starLocked} />}
        </View>
      ))}
    </View>
  ));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 33 },
  row: { flexDirection: 'row' },
  place: { width: 45, height: 51, alignItems: 'center', justifyContent: 'center' },
  connection: { position: 'absolute', left: -13.5, width: 27, height: 1, backgroundColor: colors.starLine },
  texts: { marginHorizontal: 24, marginBottom: 18 },
  title: { color: colors.text },
  about: { color: colors.textSoft, marginTop: 4 },
  status: { color: colors.textQuiet, marginTop: 2, marginBottom: 16 },
});
