import { ComponentRef, memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors, talkingStyle } from '../constants/theme';
import { Block, maxWidth, Space, step, toWords } from '../utils/floating_words';
import type { Correction } from '../utils/corrections';
import type { Scrolling } from '../utils/use_scrolling';
import type { Message } from '../utils/use_talking';
import { MovingWords, usePlacedWords } from './Corrected';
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
  /** By the number of the message */
  corrections: Record<number, Correction | null>;
  /** There is a reason under the big message, so the newer ones have to go away */
  hidesNewer: boolean;
};

/** The conversation in Snakk. The message you are at is the biggest, and the others float away from it. */
export function FloatingWords({
  messages, wordsShown, space, scrolling, corrections, hidesNewer,
}: FloatingWordsProps) {
  const tilt = useTilt();
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const { screenWidth, top, bottom, lift, raise, waiting } = space;
  const { places, show, big, cameFrom, opened, tap } = scrolling;

  const blocks = useMemo(() => {
    const newestFirst = [...messages].reverse();
    const unknown = newestFirst.findIndex(({ key }) => !sizes[key]);
    return newestFirst.slice(0, unknown === -1 ? undefined : unknown)
      .map(({ key, you, text }): Block => ({ key, you, fontSize: talkingStyle(text).fontSize!, ...sizes[key] }));
  }, [messages, sizes]);

  useLayoutEffect(() => {
    if (blocks.length) show({ blocks, space: { screenWidth, top, bottom, lift, raise, waiting } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- show is a new function every time, but always does the same
  }, [blocks, screenWidth, top, bottom, lift, raise, waiting]);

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
        correction={message.id === undefined ? null : corrections[message.id]}
        isOpen={opened.includes(message.key)}
        isHidden={hidesNewer && age < big}
        age={message.you ? age : 0} // Only yours can be tapped, and the others don't have to be drawn again
        onTap={tap}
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

const SPACE = 0.24; // Between two words, compared to the size of the text
type Size = Pick<Block, 'height' | 'right'>;
type ViewOnScreen = ComponentRef<typeof View>;

type LineProps = {
  message: Message;
  correction?: Correction | null;
  isOpen: boolean;
  isHidden: boolean;
  age: number;
  onTap: (key: string, age: number) => void;
  places: Scrolling['places'];
  color: string;
  wordsShown: number | null;
  width: number;
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
  onSize: (key: string, size: Size) => void;
};

// Only drawn again when something about this message changes, or passing a message would be heavy work
const Line = memo(function Line({
  message, correction, isOpen, isHidden, age, onTap, places, color, wordsShown, width, tiltX, tiltY, onSize,
}: LineProps) {
  const { key, you, text, notSent } = message;
  const { talk, write } = useTexts();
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

  // With a correction, the two kinds of words get dimmer on their own
  const [isMarked, setIsMarked] = useState(false);
  const mark = useCallback((size: Size) => {
    setIsMarked(true);
    onSize(key, size);
  }, [key, onSize]);

  const shown = useDerivedValue(() => withTiming(isHidden ? 0 : 1, { duration: 400 }));
  const style = useAnimatedStyle(() => {
    const place = places.get()[key];
    if (!place) return { opacity: 0 };
    const { left, top, scale, depth, light } = place;
    return {
      opacity: (isMarked ? 1 : light) * shown.get(),
      transform: [
        { translateX: left + tiltX.get() * depth * scale },
        { translateY: top + tiltY.get() * depth * scale },
        { scale },
      ],
    };
  });

  const label = !correction ? `${you ? talk.youSaid : talk.rodSaid} ${text}`
    : isOpen ? `${write.rightVersion} ${correction.right.map((word) => word.right).join(' ')}. ${correction.reason}`
      : `${write.saidWithMistake} ${text}`;

  return (
    <Animated.View
      accessible
      accessibilityRole={correction ? 'button' : undefined}
      accessibilityState={correction ? { expanded: isOpen } : undefined}
      accessibilityActions={correction ? ACTIVATE : undefined}
      onAccessibilityAction={() => onTap(key, age)} // Screen readers can't tap a place on the screen
      accessibilityLabel={label}
      style={[styles.line, { width }, style]}
    >
      {!isMarked && (
        <View ref={line} style={[styles.words, notSent && styles.notSent]}>
          {toWords(text).map((word, n) => (
            <View key={n} ref={(view) => { words.current[n] = view; }} style={{ marginRight: SPACE * look.fontSize! }}>
              <Word
                text={word}
                look={look}
                color={color}
                state={wordsShown === null ? 'said' : n < wordsShown ? 'lightsUp' : 'waits'}
              />
            </View>
          ))}
        </View>
      )}
      {correction && (
        <MarkedWords
          correction={correction}
          isOpen={isOpen}
          look={look}
          color={color}
          width={width}
          messageKey={key}
          places={places}
          onSize={mark}
        />
      )}
    </Animated.View>
  );
});

const ACTIVATE = [{ name: 'activate' }];
const DIMMEST_MISTAKE = 0.66; // So you still see it in older messages

type MarkedWordsProps = {
  correction: Correction;
  isOpen: boolean;
  look: ReturnType<typeof talkingStyle>;
  color: string;
  width: number;
  messageKey: string;
  places: Scrolling['places'];
  onSize: (size: Size) => void;
};

/** A message with a correction. */
function MarkedWords({ correction, isOpen, look, color, width, messageKey, places, onSize }: MarkedWordsProps) {
  const space = SPACE * look.fontSize!;
  const placed = usePlacedWords(correction, {
    isOpen, maxWidth: width - space, look: { words: look, color, space, scales: false, fontScale: 1 },
  });
  const { box } = placed;
  const isReady = box !== null;
  useLayoutEffect(() => {
    if (box) onSize({ height: box.height, right: box.right });
  }, [box, onSize]);

  const others = useAnimatedStyle(() => ({ opacity: isReady ? places.get()[messageKey]?.light ?? 0 : 0 }));
  const mistakes = useAnimatedStyle(() => ({
    opacity: isReady ? Math.max(DIMMEST_MISTAKE, places.get()[messageKey]?.light ?? 0) : 0,
  }));
  return (
    <>
      <Animated.View style={[styles.marked, { width }, others]}>
        <MovingWords placed={placed} only="others" />
      </Animated.View>
      <Animated.View style={[styles.marked, { width }, mistakes]}>
        <MovingWords placed={placed} only="mistakes" />
      </Animated.View>
    </>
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
  marked: { position: 'absolute', left: 0, top: 0 },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  notSent: { opacity: 0.55 },
  hidden: { opacity: 0 },
  glow: {
    position: 'absolute', left: -GLOW_ROOM, right: -GLOW_ROOM - 5, top: -GLOW_ROOM, padding: GLOW_ROOM,
    textShadowColor: 'rgba(255, 255, 255, 0.95)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 24,
  },
});
