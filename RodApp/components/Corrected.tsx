import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, TextStyle, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { colors, type } from '../constants/theme';
import { Correction, placeWords, Size, STAR, Word } from '../utils/corrections';
import { Star } from './Star';

const SPACE = 0.254; // How wide a space is in our font, compared to the size of the text
const SOFT_STOP = cubicBezier(0.2, 0.7, 0.2, 1);
const STAR_BOX = { gap: 12, end: 14 }; // The star in a gap, and the one after a whole message
const BEFORE_END_STAR = 6;
const appear = { from: { opacity: 0 }, to: { opacity: 1 } };
const colour = { from: { color: colors.bubbleYouText }, to: { color: colors.correction } };
const once = { animationDuration: '1.2s', animationTimingFunction: 'ease-out' } as const;

// The colour only comes softly the first time, not when you scroll back to the message
const seen = new WeakSet<Correction>();

type Look = { word: Word; text: string; from: 'said' | 'right' };

type CorrectedProps = {
  correction: Correction;
  /** Shows the right version */
  isOpen: boolean;
  /** How wide the lines can be */
  maxWidth: number;
  /** The message without colours, until every word is measured */
  children: ReactNode;
};

/** What you wrote, with the mistakes in the correction colour. When it opens, the words move to the right version. */
export function Corrected({ correction, isOpen, maxWidth, children }: CorrectedProps) {
  const { said, right, isWhole } = correction;
  const { fontScale } = useWindowDimensions();
  const calm = useReducedMotion();
  const [isNew] = useState(() => !seen.has(correction));
  useEffect(() => { seen.add(correction); }, [correction]);

  // A word that is written differently in the two versions is there twice, and one fades into the other
  const looks = useMemo((): Look[] => [
    ...said.map((word): Look => ({ word, text: word.said!, from: 'said' })),
    ...right.filter((word) => word.right !== word.said).map((word): Look => ({ word, text: word.right!, from: 'right' })),
  ], [said, right]);

  const measured = useRef<(Size | undefined)[]>([]);
  const [sizes, setSizes] = useState<Size[] | null>(null);
  const measure = (i: number) => ({ nativeEvent: { layout: { width, height } } }: LayoutChangeEvent) => {
    measured.current[i] = { width, height };
    if (looks.every((_look, n) => measured.current[n])) setSizes([...measured.current] as Size[]);
  };

  const versions = useMemo(() => {
    if (!sizes) return null;
    const space = SPACE * type.body.fontSize! * fontScale;
    const place = (words: Word[], version: 'said' | 'right') => {
      const pieces = words.map((word, i) => {
        const size = sizes[looks.findIndex((look) => (
          look.word === word && (look.from === version || word.said === word.right)
        ))];
        const isStar = version === 'said' && word.said === STAR;
        const afterStar = version === 'said' && i > 0 && words[i - 1].said === STAR;
        return { ...size, space: afterStar ? 0 : isStar && isWhole ? BEFORE_END_STAR : space, hangs: isStar };
      });
      const { places, ...box } = placeWords(pieces, maxWidth);
      return { box, places: new Map(words.map((word, i) => [word, places[i]])) };
    };
    const withoutStars = said.filter((word) => word.said !== STAR);
    return { plain: place(withoutStars, 'said'), said: place(said, 'said'), right: place(right, 'right') };
  }, [sizes, looks, said, right, isWhole, maxWidth, fontScale]);

  // First exactly where the words already stood. Then the message makes room for the star, if there is one
  const [hasArrived, setHasArrived] = useState(false);
  const isReady = versions !== null;
  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => setHasArrived(true), 50);
    return () => clearTimeout(timer);
  }, [isReady]);

  const now = !hasArrived && isNew ? 'plain' : isOpen ? 'right' : 'said';
  const swaps = said.some((word) => word.isMistake && word.right !== null);
  const move = {
    transitionDuration: calm || !hasArrived ? '0s' : swaps ? '0.7s' : '0.6s', transitionTimingFunction: SOFT_STOP,
  } as const;

  return (
    <>
      {versions ? (
        <Animated.View style={{ ...versions[now].box, transitionProperty: ['width', 'height'], ...move }} />
      ) : children}
      <View pointerEvents="none" style={[styles.words, { width: maxWidth }, !versions && styles.hidden]}>
        {looks.map(({ word, text, from }, i) => {
          const isShown = from === (now === 'plain' ? 'said' : now) || word.said === word.right;
          // A word that is only in one of the versions stays where it is
          const place = versions && (versions[now].places.get(word) ?? versions[from].places.get(word));
          const isColoured = word.isMistake && text !== STAR;
          const fresh = isNew && isReady && from === 'said';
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
              {text === STAR ? (
                <Animated.View
                  style={[
                    styles.star,
                    { width: isWhole ? STAR_BOX.end : STAR_BOX.gap, height: type.body.lineHeight! * fontScale },
                    fresh && { animationName: appear, ...once },
                  ]}
                >
                  <Star core={1.9} glow={13} warm />
                </Animated.View>
              ) : (
                <WordText
                  text={text}
                  style={[
                    type.body, isColoured && !isWhole && type.bodyStrong,
                    { color: isColoured ? colors.correction : colors.bubbleYouText },
                  ]}
                  colours={fresh && isColoured}
                />
              )}
            </Animated.View>
          );
        })}
      </View>
    </>
  );
}

function WordText({ text, style, colours }: { text: string; style: StyleProp<TextStyle>; colours: boolean }) {
  if (!colours) return <Text style={style}>{text}</Text>;
  return <Animated.Text style={[style, { animationName: colour, ...once }]}>{text}</Animated.Text>;
}

type ReasonProps = { text: string; isOpen: boolean };

/** Why it's better that way. Makes room for itself under the message when it opens. */
export function Reason({ text, isOpen }: ReasonProps) {
  const calm = useReducedMotion();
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
