import { ReactNode, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { Texts, useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { isWord } from '../constants/word_list';
import { goBack } from '../utils/conversation_routes';
import { checkGuess, Game, isFinished, isSolved, LetterResult, LETTERS, lettersTried, TRIES } from '../utils/ordle';
import { useOrdle } from '../utils/use_ordle';

/** Ordle: one word a day. */
export default function OrdleScreen() {
  const texts = useTexts().ordle;
  const { bottom } = useSafeAreaInsets();
  const { game, guess } = useOrdle();
  const [typed, setTyped] = useState('');
  const [isUnknown, setIsUnknown] = useState(false);
  const [space, setSpace] = useState({ width: 390, height: 586 });

  const isOver = !!game && isFinished(game);
  const canType = !!game && !isOver;
  const write = (word: string) => {
    if (!canType) return;
    setTyped(word.slice(0, LETTERS));
    setIsUnknown(false);
  };
  const tryWord = () => {
    if (!canType || typed.length < LETTERS) return;
    if (!isWord(typed)) {
      setIsUnknown(true);
      return;
    }
    guess(typed);
    setTyped('');
    AccessibilityInfo.announceForAccessibility(readGuess(typed, checkGuess(typed, game.word), texts));
  };

  const message = isUnknown ? texts.unknown : !game ? '' : getMessage(game, texts);
  // Smaller tiles on small phones, so the keyboard always has room
  const tile = Math.min(
    54, (space.height - GRID_TOP - SMALLEST_MESSAGE - (TRIES - 1) * GAP) / TRIES,
    (space.width - 48 - (LETTERS - 1) * GAP) / LETTERS,
  );

  return (
    <View style={styles.screen}>
      <Sky brightness={0.35} />
      <TopBar title={texts.title} onBack={goBack} />
      <View onLayout={(e) => setSpace(e.nativeEvent.layout)} style={styles.space}>
        <View style={styles.grid}>
          {Array.from({ length: TRIES }, (_, row) => {
            const guessed = game?.guesses[row];
            const word = guessed ?? (row === game?.guesses.length ? typed : '');
            const results = guessed && game ? checkGuess(guessed, game.word) : [];
            return (
              <View
                key={row}
                accessible
                accessibilityLabel={`${texts.attempt(row + 1)}: ${readGuess(word, results, texts)}`}
                style={styles.row}
              >
                {Array.from({ length: LETTERS }, (_, i) => (
                  <Tile key={i} size={tile} letter={word[i] ?? ''} result={results[i]} />
                ))}
              </View>
            );
          })}
        </View>
        <View style={styles.message}>
          <Text accessibilityLiveRegion="polite" style={[type.body, styles.help, (isOver || isUnknown) && styles.important]}>
            {message}
          </Text>
        </View>
      </View>
      <View style={[styles.keyboard, { paddingBottom: Math.max(30, bottom + 14) }]}>
        <Keyboard
          results={game ? lettersTried(game) : {}}
          onLetter={(letter) => write(typed + letter)}
          onDelete={() => write(typed.slice(0, -1))}
          onTry={tryWord}
        />
      </View>
    </View>
  );
}

function getMessage(game: Game, texts: Texts['ordle']) {
  if (!isFinished(game)) return texts.help;
  if (!isSolved(game)) return `${texts.lost(game.word.toLowerCase())} ${texts.tomorrow}.`;
  return `${game.word[0]}${game.word.slice(1).toLowerCase()}! ${texts.solved(game.guesses.length)}`;
}

// The colours are not the only sign: "S, ikke i ordet. K, feil plass."
function readGuess(word: string, results: LetterResult[], texts: Texts['ordle']) {
  return [...word].map((letter, i) => (results[i] ? `${letter}, ${texts[results[i]]}.` : letter)).join(' ');
}

const tileLooks = {
  correct: { backgroundColor: colors.button, borderColor: colors.button, color: colors.buttonText },
  present: { backgroundColor: 'transparent', borderColor: colors.button, color: colors.text },
  absent: { backgroundColor: colors.tileAbsent, borderColor: colors.tileAbsent, color: colors.textQuiet },
};

function Tile({ size, letter, result }: { size: number; letter: string; result?: LetterResult }) {
  const { color, ...look } = result ? tileLooks[result] : {
    backgroundColor: 'transparent', borderColor: letter ? colors.tileTyped : colors.tileBorder, color: colors.text,
  };
  return (
    <Animated.View
      style={[styles.tile, { width: size, height: size, borderRadius: size * (12 / 54) }, look, {
        transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: '0.4s',
      }]}
    >
      <Animated.Text
        style={[styles.letter, { fontSize: size * (25 / 54), color, transitionProperty: 'color', transitionDuration: '0.4s' }]}
      >
        {letter}
      </Animated.Text>
    </Animated.View>
  );
}

const keyLooks = {
  correct: { backgroundColor: colors.button, borderColor: colors.button, color: colors.buttonText },
  present: { backgroundColor: 'transparent', borderColor: colors.button, color: colors.text },
  absent: { backgroundColor: colors.keyAbsent, borderColor: 'transparent', color: colors.keyAbsentText },
  untried: { backgroundColor: colors.buttonSecond, borderColor: 'transparent', color: colors.text },
};

type KeyboardProps = {
  results: Record<string, LetterResult>;
  onLetter: (letter: string) => void;
  onDelete: () => void;
  onTry: () => void;
};

function Keyboard({ results, onLetter, onDelete, onTry }: KeyboardProps) {
  const texts = useTexts().ordle;
  const letters = (row: string) => [...row].map((letter) => {
    const result = results[letter];
    const { color, ...look } = keyLooks[result ?? 'untried'];
    return (
      <Key key={letter} label={result ? `${letter}, ${texts[result]}` : letter} look={look} onPress={() => onLetter(letter)}>
        <Text maxFontSizeMultiplier={1.2} style={[type.key, { color }]}>{letter}</Text>
      </Key>
    );
  });
  return (
    <>
      <View style={styles.keys}>{letters('QWERTYUIOPÅ')}</View>
      <View style={styles.keys}>{letters('ASDFGHJKLØÆ')}</View>
      <View style={styles.keys}>
        <Key label={texts.tryWord} look={styles.wide} onPress={onTry}>
          <Text maxFontSizeMultiplier={1.2} style={[type.keyWide, styles.important]}>{texts.try}</Text>
        </Key>
        {letters('ZXCVBNM')}
        <Key label={texts.deleteLetter} look={styles.wide} onPress={onDelete}>
          <Icon name="close" size={20} color={colors.text} />
        </Key>
      </View>
    </>
  );
}

function Key({ label, look, onPress, children }: { label: string; look: object; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 3, bottom: 3, left: 2, right: 2 }} // No gaps between the keys for the finger
      style={({ pressed }) => [styles.key, look, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const GAP = 7;
const GRID_TOP = 32;
const SMALLEST_MESSAGE = 56;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  space: { flex: 1, paddingTop: GRID_TOP },
  grid: { gap: GAP, alignItems: 'center' },
  row: { flexDirection: 'row', gap: GAP },
  tile: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: type.button.fontFamily, includeFontPadding: false },
  message: { flex: 1, maxHeight: 130, justifyContent: 'center', paddingHorizontal: 24 },
  help: { color: colors.textQuiet, textAlign: 'center' },
  important: { color: colors.text },
  keyboard: { paddingHorizontal: 8, gap: 6 },
  keys: { flexDirection: 'row', gap: 4 },
  key: {
    flex: 1, height: 48, borderRadius: 8, borderWidth: 1, borderColor: 'transparent',
    alignItems: 'center', justifyContent: 'center',
  },
  wide: { flex: 1.9, borderWidth: 0, backgroundColor: colors.keyWide },
  pressed: { opacity: 0.7 },
});
