import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, TextStyle, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { colors, type } from '../constants/theme';
import { Correction, placeWords, Size, STAR, Word } from '../utils/corrections';
import { Star } from './Star';
import { useCalm } from '../utils/use_calm';

const SOFT_STOP = cubicBezier(0.2, 0.7, 0.2, 1);
const appear = { from: { opacity: 0 }, to: { opacity: 1 } };
const once = { animationDuration: '1.2s', animationTimingFunction: 'ease-out' } as const;

// The colour only comes softly the first time, not when you scroll back to the message
const seen = new WeakSet<Correction>();

// The star, compared to the size of the text. Drawn at 17, in a gap and after a whole message
const STAR_SIZE = { gap: 12 / 17, end: 14 / 17, beforeEnd: 6 / 17, core: 1.9 / 17, glow: 13 / 17 };

export type WordLook = {
  words: TextStyle;
  /** The words with a mistake, when it isn't the whole sentence */
  mistakes?: TextStyle;
  color: string;
  /** The room between two words */
  space: number;
  /** If the text follows the text size of the phone, and how much bigger that makes it */
  scales: boolean;
  fontScale: number;
};

type Drawn = { word: Word; text: string; from: 'said' | 'right' };
type Options = { isOpen: boolean; maxWidth: number; look: WordLook };

/** Measures every word, and knows where it stands in what you wrote and in the right version. */
export function usePlacedWords(correction: Correction, { isOpen, maxWidth, look }: Options) {
  const { said, right, isWhole } = correction;
  const { space, fontScale } = look;
  const textSize = look.words.fontSize! * fontScale;
  const calm = useCalm();
  const [isNew] = useState(() => !seen.has(correction));
  useEffect(() => { seen.add(correction); }, [correction]);

  // A word that is written differently in the two versions is there twice, and one fades into the other
  const drawn = useMemo((): Drawn[] => [
    ...said.map((word): Drawn => ({ word, text: word.said!, from: 'said' })),
    ...right.filter((word) => word.right !== word.said).map((word): Drawn => ({ word, text: word.right!, from: 'right' })),
  ], [said, right]);

  const measured = useRef<(Size | undefined)[]>([]);
  const [sizes, setSizes] = useState<Size[] | null>(null);
  const measure = (i: number) => ({ nativeEvent: { layout: { width, height } } }: LayoutChangeEvent) => {
    measured.current[i] = { width, height };
    if (drawn.every((_one, n) => measured.current[n])) setSizes([...measured.current] as Size[]);
  };

  const versions = useMemo(() => {
    if (!sizes) return null;
    const place = (words: Word[], version: 'said' | 'right') => {
      const pieces = words.map((word, i) => {
        const size = sizes[drawn.findIndex((one) => (
          one.word === word && (one.from === version || word.said === word.right)
        ))];
        const isStar = version === 'said' && word.said === STAR;
        const afterStar = version === 'said' && i > 0 && words[i - 1].said === STAR;
        const before = afterStar ? 0 : isStar && isWhole ? STAR_SIZE.beforeEnd * textSize : space;
        return { ...size, space: before, hangs: isStar };
      });
      const { places, ...box } = placeWords(pieces, maxWidth);
      return { box, places: new Map(words.map((word, i) => [word, places[i]])) };
    };
    const withoutStars = said.filter((word) => word.said !== STAR);
    return { plain: place(withoutStars, 'said'), said: place(said, 'said'), right: place(right, 'right') };
  }, [sizes, drawn, said, right, isWhole, maxWidth, space, textSize]);

  // First exactly where the words already stood. Then the message makes room for the star, if there is one
  const [hasArrived, setHasArrived] = useState(false);
  const isReady = versions !== null;
  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => setHasArrived(true), 50);
    return () => clearTimeout(timer);
  }, [isReady]);

  const now: keyof NonNullable<typeof versions> = !hasArrived && isNew ? 'plain' : isOpen ? 'right' : 'said';
  const swaps = said.some((word) => word.isMistake && word.right !== null);
  const move = {
    transitionDuration: calm || !hasArrived ? '0s' : swaps ? '0.7s' : '0.6s', transitionTimingFunction: SOFT_STOP,
  } as const;

  return { drawn, measure, versions, now, move, isNew, isWhole, look, textSize, box: versions?.[now].box ?? null };
}

type MovingWordsProps = {
  placed: ReturnType<typeof usePlacedWords>;
  /** Only the words with a mistake, or only the others */
  only?: 'mistakes' | 'others';
};

/** What you wrote, with the mistakes in the correction colour. When it opens, the words move to the right version. */
export function MovingWords({ placed, only }: MovingWordsProps) {
  const { drawn, measure, versions, now, move, isNew, isWhole, look, textSize } = placed;
  return drawn.map(({ word, text, from }, i) => {
    if (only && word.isMistake !== (only === 'mistakes')) return null;
    const isShown = from === (now === 'plain' ? 'said' : now) || word.said === word.right;
    // A word that is only in one of the versions stays where it is
    const place = versions && (versions[now].places.get(word) ?? versions[from].places.get(word));
    const isStar = text === STAR;
    const isColoured = word.isMistake && !isStar;
    const isFresh = isNew && versions !== null && from === 'said';
    const starBox = { width: (isWhole ? STAR_SIZE.end : STAR_SIZE.gap) * textSize, height: lineHeight(look) };
    return (
      <Animated.View
        key={i}
        onLayout={measure(i)}
        style={[styles.word, {
          opacity: isShown ? 1 : 0,
          transform: [{ translateX: place?.left ?? 0 }, { translateY: place?.top ?? 0 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: [isShown ? '0.6s' : '0.45s', move.transitionDuration],
          transitionDelay: [isShown ? '0.15s' : '0s', '0s'],
          transitionTimingFunction: ['ease', SOFT_STOP],
        }]}
      >
        {isStar ? (
          <Animated.View style={[styles.star, starBox, isFresh && { animationName: appear, ...once }]}>
            <Star core={STAR_SIZE.core * textSize} glow={STAR_SIZE.glow * textSize} warm />
          </Animated.View>
        ) : (
          <WordText
            text={text}
            scales={look.scales}
            style={[
              look.words, isColoured && !isWhole && look.mistakes, { color: isColoured ? colors.correction : look.color },
            ]}
            comesFrom={isFresh && isColoured ? look.color : null}
          />
        )}
      </Animated.View>
    );
  });
}

const lineHeight = (look: WordLook) => look.words.lineHeight! * look.fontScale;

type WordTextProps = {
  text: string;
  scales: boolean;
  style: StyleProp<TextStyle>;
  /** The colour it had before. null if it doesn't change */
  comesFrom: string | null;
};

function WordText({ text, scales, style, comesFrom }: WordTextProps) {
  if (comesFrom === null) return <Text allowFontScaling={scales} style={style}>{text}</Text>;
  const colour = { from: { color: comesFrom }, to: { color: colors.correction } };
  return (
    <Animated.Text allowFontScaling={scales} style={[style, { animationName: colour, ...once }]}>{text}</Animated.Text>
  );
}

type CorrectedProps = {
  correction: Correction;
  /** Shows the right version */
  isOpen: boolean;
  /** How wide the lines can be */
  maxWidth: number;
  /** The message without colours, until every word is measured */
  children: ReactNode;
};

/** The words in a bubble in Skriv. The bubble changes its size with them. */
export function Corrected({ correction, isOpen, maxWidth, children }: CorrectedProps) {
  const { fontScale } = useWindowDimensions();
  const look = {
    words: type.body, mistakes: type.bodyStrong, color: colors.bubbleYouText,
    space: 0.254 * type.body.fontSize! * fontScale, scales: true, fontScale, // How wide a space is in our font
  };
  const placed = usePlacedWords(correction, { isOpen, maxWidth, look });
  const { box, move } = placed;
  return (
    <>
      {box ? (
        <Animated.View
          style={{ width: box.width, height: box.height, transitionProperty: ['width', 'height'], ...move }}
        />
      ) : children}
      <View pointerEvents="none" style={[styles.words, { width: maxWidth }, !box && styles.hidden]}>
        <MovingWords placed={placed} />
      </View>
    </>
  );
}

type ReasonProps = { text: string; isOpen: boolean };

/** Why it's better that way. Makes room for itself under the message when it opens. */
export function Reason({ text, isOpen }: ReasonProps) {
  const calm = useCalm();
  const [height, setHeight] = useState(0);
  return (
    <Animated.View
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
      style={[styles.reasonRoom, {
        height: isOpen ? height + ABOVE_REASON : 0,
        opacity: isOpen ? 1 : 0,
        transitionProperty: ['height', 'opacity'],
        transitionDuration: [calm ? '0s' : '0.6s', '0.5s'],
        transitionTimingFunction: [SOFT_STOP, 'ease'],
      }]}
    >
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={styles.reasonPlace}>
        <Text textBreakStrategy="balanced" style={[type.reason, styles.reason]}>{text}</Text>
      </View>
    </Animated.View>
  );
}

const ABOVE_REASON = 6;
const styles = StyleSheet.create({
  words: { position: 'absolute', left: 17, top: 12 },
  hidden: { opacity: 0 },
  word: { position: 'absolute', left: 0, top: 0 },
  star: { alignItems: 'center', justifyContent: 'center' },
  reasonRoom: { alignSelf: 'stretch', overflow: 'hidden' },
  // Not maxWidth here: phones would measure the text wider than it's drawn, and cut off the last line
  reasonPlace: { position: 'absolute', left: 0, right: 0, top: ABOVE_REASON, alignItems: 'flex-end' },
  reason: { maxWidth: 300, textAlign: 'right', color: colors.correction },
});
