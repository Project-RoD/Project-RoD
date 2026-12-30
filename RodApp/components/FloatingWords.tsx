import { ComponentRef, memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors, talkingStyle } from '../constants/theme';
import { Block, maxWidth, Space, step, toWords } from '../utils/floating_words';
import type { Scrolling } from '../utils/use_scrolling';
import type { Message } from '../utils/use_talking';
import { useTilt } from './Sky';

// Only the messages near the big one are drawn, or a long conversation would be slow. More than there is room for
const OLDER = 12;
const NEWER = 3;
const isNear = (age: number, big: number) => age < big + OLDER && age >= big - NEWER;

type FloatingWordsProps = {
  /** The oldest first */
  messages: Message[];
  /** How many words of the newest message are said so far. null when it isn't being said right now */
  wordsShown: number | null;
  space: Space;
  scrolling: Scrolling;
};

/** The conversation in Snakk. The message you are at is the biggest, and the others float away from it. */
export function FloatingWords({ messages, wordsShown, space, scrolling }: FloatingWordsProps) {
  const tilt = useTilt();
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const { screenWidth, top, bottom, lift, waiting } = space;
  const { places, show, big, cameFrom } = scrolling;

  const blocks = useMemo(() => {
    const newestFirst = [...messages].reverse();
    const unknown = newestFirst.findIndex(({ key }) => !sizes[key]);
    return newestFirst.slice(0, unknown === -1 ? undefined : unknown)
      .map(({ key, you, text }): Block => ({ key, you, fontSize: talkingStyle(text).fontSize!, ...sizes[key] }));
  }, [messages, sizes]);

  useLayoutEffect(() => {
    if (blocks.length) show({ blocks, space: { screenWidth, top, bottom, lift, waiting } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- show is a new function every time, but always does the same
  }, [blocks, screenWidth, top, bottom, lift, waiting]);

  const onSize = useCallback((key: string, { height, right }: Size) => setSizes((before) => (
    before[key]?.height === height && before[key].right === right ? before : { ...before, [key]: { height, right } }
  )), []);

  return messages.map((message, i) => {
    const age = messages.length - 1 - i;
    // The newest is always there, or its words would light up once more when you come back to it while RoD talks
    if (age > 0 && !isNear(age, big) && !isNear(age, cameFrom)) return null;
    return (
      <Line
        key={message.key}
        message={message}
        places={places}
        color={step(message.you ? colors.talkYou.words : colors.talkRod.words, Math.abs(age - big) + (waiting ? 1 : 0))}
        wordsShown={age === 0 ? wordsShown : null}
        width={maxWidth(message.you, screenWidth)}
        tiltX={tilt.x}
        tiltY={tilt.y}
        onSize={onSize}
      />
    );
  });
}

type Size = Pick<Block, 'height' | 'right'>;
type ViewOnScreen = ComponentRef<typeof View>;

type LineProps = {
  message: Message;
  places: Scrolling['places'];
  color: string;
  wordsShown: number | null;
  width: number;
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
  onSize: (key: string, size: Size) => void;
};

// Only drawn again when something about this message changes, or passing a message would be heavy work
const Line = memo(function Line({ message, places, color, wordsShown, width, tiltX, tiltY, onSize }: LineProps) {
  const { key, you, text, notSent } = message;
  const texts = useTexts().talk;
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

  const style = useAnimatedStyle(() => {
    const place = places.get()[key];
    if (!place) return { opacity: 0 };
    const { left, top, scale, depth, light } = place;
    return {
      opacity: light,
      transform: [
        { translateX: left + tiltX.get() * depth * scale },
        { translateY: top + tiltY.get() * depth * scale },
        { scale },
      ],
    };
  });

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${you ? texts.youSaid : texts.rodSaid} ${text}`}
      style={[styles.line, { width }, style]}
    >
      <View ref={line} style={[styles.words, notSent && styles.notSent]}>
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
});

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
          look, { color },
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
  notSent: { opacity: 0.55 },
  hidden: { opacity: 0 },
  glow: {
    position: 'absolute', left: -GLOW_ROOM, right: -GLOW_ROOM - 5, top: -GLOW_ROOM, padding: GLOW_ROOM,
    textShadowColor: 'rgba(255, 255, 255, 0.95)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 24,
  },
});
