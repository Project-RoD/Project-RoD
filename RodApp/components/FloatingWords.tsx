import { ComponentRef, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors, talkingStyle } from '../constants/theme';
import { Block, maxWidth, Place, placeMessages, step, toWords } from '../utils/floating_words';
import type { Message } from '../utils/use_talking';
import { useTilt } from './Sky';

const MOST_MESSAGES = 12; // More than there is room for, even on a tall screen

type FloatingWordsProps = {
  /** The oldest first */
  messages: Message[];
  /** How many words of the newest message are said so far. null when it isn't being said right now */
  wordsShown: number | null;
  screenWidth: number;
  /** Where the newest message ends */
  bottom: number;
  /** Someone is about to say something, so make room for it */
  waiting: boolean;
};

/** The conversation in Snakk. The newest message is the biggest, and the older ones float up and away. */
export function FloatingWords({ messages, wordsShown, screenWidth, bottom, waiting }: FloatingWordsProps) {
  const tilt = useTilt();
  const [sizes, setSizes] = useState<Record<string, Size>>({});

  const shown = messages.slice(-MOST_MESSAGES);
  const isMeasured = shown.every(({ key }) => sizes[key]);
  const blocks: Block[] = shown.map(({ key, you, text }) => (
    { you, fontSize: talkingStyle(text).fontSize!, ...(sizes[key] ?? { height: 0, right: 0 }) }
  ));
  const places = isMeasured ? placeMessages(blocks, { screenWidth, bottom, waiting }) : [];

  const onSize = (key: string, size: Size) => setSizes((before) => ({ ...before, [key]: size }));

  return shown.map((message, i) => {
    const age = shown.length - 1 - i;
    return (
      <Line
        key={message.key}
        message={message}
        place={places[i]}
        color={step(message.you ? colors.talkYou : colors.talkRod, age + (waiting ? 1 : 0))}
        wordsShown={age === 0 ? wordsShown : null}
        width={maxWidth(message.you, screenWidth)}
        tilt={tilt}
        onSize={onSize}
      />
    );
  });
}

type Size = Pick<Block, 'height' | 'right'>;
type ViewOnScreen = ComponentRef<typeof View>;

type LineProps = {
  message: Message;
  place?: Place;
  color: string;
  wordsShown: number | null;
  width: number;
  tilt: ReturnType<typeof useTilt>;
  onSize: (key: string, size: Size) => void;
};

const SLIDE = { duration: 800, easing: Easing.bezier(0.2, 0.7, 0.2, 1) };

function Line({ message, place, color, wordsShown, width, tilt, onSize }: LineProps) {
  const { key, you, text, notSent } = message;
  const texts = useTexts().talk;
  const calm = useReducedMotion();
  const look = talkingStyle(text);
  const line = useRef<ViewOnScreen>(null);
  const words = useRef<(ViewOnScreen | null)[]>([]);

  // How big the message is at full size. These numbers don't change when it shrinks
  useLayoutEffect(() => {
    if (!line.current) return;
    const ends = words.current.map((word) => (word ? word.offsetLeft + word.offsetWidth : 0));
    onSize(key, { height: line.current.offsetHeight, right: Math.max(...ends) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the size can change
  }, [key, text, width]);

  const left = useSharedValue(0);
  const top = useSharedValue(0);
  const scale = useSharedValue(1);
  const depth = useSharedValue(0);
  const isPlaced = useRef(false);
  useLayoutEffect(() => {
    if (!place) return;
    // A new message starts in its own place, so it never slides over the others
    const move = isPlaced.current && !calm ? (to: number) => withTiming(to, SLIDE) : (to: number) => to;
    left.set(move(place.left));
    top.set(move(place.top));
    scale.set(move(place.scale));
    depth.set(move(place.depth));
    isPlaced.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place is a new object every time, but only its numbers matter
  }, [place?.left, place?.top, place?.scale, place?.depth, calm]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: left.get() + tilt.x.get() * depth.get() * scale.get() },
      { translateY: top.get() + tilt.y.get() * depth.get() * scale.get() },
      { scale: scale.get() },
    ],
  }));

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${you ? texts.youSaid : texts.rodSaid} ${text}`}
      style={[styles.line, { width, opacity: !place ? 0 : notSent ? 0.55 : 1 }, style]}
    >
      <View ref={line} style={styles.words}>
        {toWords(text).map((word, n) => (
          <View key={n} ref={(view) => { words.current[n] = view; }} style={{ marginRight: 0.24 * look.fontSize! }}>
            <Word
              text={word}
              look={look}
              color={color}
              state={wordsShown === null ? 'said' : n < wordsShown ? 'lightsUp' : 'waits'}
            />
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const appear = { '0%': { opacity: 0 }, '35%': { opacity: 1 }, '100%': { opacity: 1 } };
const glow = { '0%': { opacity: 0 }, '35%': { opacity: 1 }, '100%': { opacity: 0 } };
const once = { animationDuration: '1s', animationTimingFunction: 'ease-out', animationFillMode: 'both' } as const;

type WordProps = {
  text: string;
  look: ReturnType<typeof talkingStyle>;
  color: string;
  state: 'waits' | 'lightsUp' | 'said';
};

function Word({ text, look, color, state }: WordProps) {
  return (
    <>
      <Animated.Text
        allowFontScaling={false}
        style={[
          look, styles.word, { color },
          state === 'waits' && styles.hidden,
          state === 'lightsUp' && { animationName: appear, ...once },
        ]}
      >
        {text}
      </Animated.Text>
      {state === 'lightsUp' && (
        <Animated.Text
          allowFontScaling={false}
          style={[look, styles.glow, { color, animationName: glow, ...once }]}
        >
          {text}
        </Animated.Text>
      )}
    </>
  );
}

// Android cuts off a glow that goes outside the text's own box. 5 extra, so a rounded width never splits a word
const GLOW_ROOM = 30;
const styles = StyleSheet.create({
  line: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  word: { transitionProperty: 'color', transitionDuration: '0.9s' },
  hidden: { opacity: 0 },
  glow: {
    position: 'absolute', left: -GLOW_ROOM, right: -GLOW_ROOM - 5, top: -GLOW_ROOM, padding: GLOW_ROOM,
    textShadowColor: 'rgba(255, 255, 255, 0.95)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 24,
  },
});
