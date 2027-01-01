import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanGestureConfig, TapGestureConfig, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useDerivedValue, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import {
  Block, follow, fromLine, GLIDE, glideFrom, messageAt, NEWEST, Place, placeMessages, Scroll, settle, Space, toLine,
} from './floating_words';
import { useCalm } from './use_calm';

type Layout = { blocks: Block[]; space: Space };
type Places = Record<string, Place>;

const SLIDE = { duration: 800, easing: Easing.bezier(0.2, 0.7, 0.2, 1) };
const START_AFTER = 6; // Shorter than this is a tap

/** Where every message is right now. late: how far each one still had to go when it started to move. part: how much is left */
function placesNow({ blocks, space }: Layout, scroll: Scroll, late: Places, part: number): Places {
  'worklet';
  const places: Places = {};
  placeMessages(blocks, space, scroll).forEach((goal, age) => {
    const { key } = blocks[age];
    const from = late[key];
    places[key] = !from ? goal : {
      left: goal.left + from.left * part,
      top: goal.top + from.top * part,
      scale: goal.scale + from.scale * part,
      depth: goal.depth + from.depth * part,
      light: goal.light + from.light * part,
    };
  });
  return places;
}

const OPENS_AFTER = 550; // First a message becomes the big one, and then its words move

/** Moves the words in Snakk: with your finger, and by themselves when somebody says something. */
export function useScrolling(canScroll: boolean, hasCorrection: (key: string) => boolean) {
  const calm = useCalm();
  const layout = useSharedValue<Layout | null>(null);
  const line = useSharedValue(0); // How far you have scrolled
  const late = useSharedValue<Places>({});
  const part = useSharedValue(0);
  const latestTap = useRef<(key: string, age: number) => void>(() => {});
  const finger = useSharedValue<{ y: number; moved: number; speed: number } | null>(null);

  const [view, setView] = useState({ big: 0, moved: false, isStill: true });
  const [cameFrom, setCameFrom] = useState(0);
  const [opened, setOpened] = useState<string[]>([]);
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(opening.current), []);

  const scroll = useDerivedValue(() => {
    const now = layout.get();
    return now ? fromLine(line.get(), now.blocks, now.space) : NEWEST;
  });
  const places = useDerivedValue(() => {
    const now = layout.get();
    return now ? placesNow(now, scroll.get(), late.get(), part.get()) : {};
  });

  // Everything moves from where it is to its new place. A new message starts in its own place, so it never slides over the others
  const moveTo = useCallback((next: Layout, goTo: number | null) => {
    'worklet';
    const before = layout.get();
    const was = before ? fromLine(line.get(), before.blocks, before.space) : NEWEST;
    const seen = before && !calm ? placesNow(before, was, late.get(), part.get()) : {};

    // Stay at the same message. If its place on the line has changed, a glide has to stop there
    const same = toLine(was, next.blocks, next.space);
    if (goTo !== null) line.set(toLine({ age: goTo, inside: 0 }, next.blocks, next.space));
    else if (Math.abs(same - line.get()) > 0.5) {
      line.set(finger.get() ? same : toLine(settle(was, 0, next.blocks, next.space), next.blocks, next.space));
    }

    const goals = placesNow(next, fromLine(line.get(), next.blocks, next.space), {}, 0);
    const nextLate: Places = {};
    for (const key in goals) {
      const [old, goal] = [seen[key], goals[key]];
      if (old) {
        nextLate[key] = {
          left: old.left - goal.left,
          top: old.top - goal.top,
          scale: old.scale - goal.scale,
          depth: old.depth - goal.depth,
          light: old.light - goal.light,
        };
      }
    }
    layout.set(next);
    late.set(nextLate);
    part.set(1);
    part.set(withTiming(0, SLIDE));
  }, [calm, layout, line, late, part, finger]);

  // The same object every time, so the pull isn't set up again each time you pass a message
  const pull = useMemo((): PanGestureConfig => ({
    enabled: canScroll,
    activeOffsetY: [-START_AFTER, START_AFTER],
    onBegin: (e) => {
      'worklet';
      cancelAnimation(line); // A finger stops the glide
      finger.set({ y: e.absoluteY, moved: 0, speed: 0 });
    },
    onActivate: (e) => {
      'worklet';
      finger.set({ y: e.absoluteY, moved: 0, speed: 0 });
    },
    onUpdate: (e) => {
      'worklet';
      const [now, last] = [layout.get(), finger.get()];
      if (!now || !last) return;
      const down = e.absoluteY - last.y;
      line.set(follow(line.get(), down, now.blocks, now.space));
      finger.set({ y: e.absoluteY, moved: last.moved + down, speed: 0 });
    },
    onDeactivate: (e) => {
      'worklet';
      const last = finger.get();
      if (last && !e.canceled) finger.set({ ...last, speed: e.velocityY });
    },
    onFinalize: () => {
      'worklet';
      const [now, last] = [layout.get(), finger.get()];
      finger.set(null);
      if (!now || !last || now.space.waiting) return;
      const { target, speed } = glideFrom(line.get(), last, now.blocks, now.space);
      // Also when nothing else may move: your finger started this, and the other lists on the phone glide too
      if (target !== line.get()) line.set(withSpring(target, { ...GLIDE, velocity: speed, reduceMotion: ReduceMotion.Never }));
    },
  }), [canScroll, layout, line, finger]);
  const tap = useCallback((key: string, age: number) => latestTap.current(key, age), []);
  const press = useMemo((): TapGestureConfig => ({
    enabled: canScroll,
    maxDistance: START_AFTER,
    onActivate: (e) => {
      'worklet';
      const now = layout.get();
      const age = now ? messageAt(e.x, e.y, now.blocks, places.get()) : -1;
      if (now && age >= 0) scheduleOnRN(tap, now.blocks[age].key, age);
    },
  }), [canScroll, layout, places, tap]);
  const gesture = useSimultaneousGestures(usePanGesture(pull), useTapGesture(press));

  // The colours and the buttons only need to know when you pass a message
  useAnimatedReaction(
    () => {
      const { age, inside } = scroll.get();
      return { big: Math.max(0, Math.round(age)), moved: age > 0.02 || inside > 2, isStill: Math.abs(age - Math.round(age)) < 0.02 && inside <= 2 };
    },
    (now, before) => {
      const isSame = before && now.big === before.big && now.moved === before.moved && now.isStill === before.isStill;
      if (before && !isSame) scheduleOnRN(setView, now);
    },
  );

  /** Call this when the conversation or the space for it changes. */
  const show = (next: Layout) => {
    scheduleOnUI(() => {
      'worklet';
      moveTo(next, next.space.waiting ? 0 : null);
    });
  };

  const toMessage = (age: number) => {
    setCameFrom(view.big);
    scheduleOnUI(() => {
      'worklet';
      const now = layout.get();
      if (now) moveTo(now, age);
    });
  };

  const onTap = (key: string, age: number) => {
    if (!canScroll || !hasCorrection(key)) return;
    clearTimeout(opening.current);
    const isOpen = opened.includes(key);
    if (age === view.big) setOpened(isOpen ? opened.filter((other) => other !== key) : [...opened, key]);
    else {
      toMessage(age);
      if (!isOpen) opening.current = setTimeout(() => setOpened((before) => [...before, key]), OPENS_AFTER);
    }
  };
  useEffect(() => { latestTap.current = onTap; });

  return {
    gesture, places, show, toMessage,
    /** The keys of the messages that show the right version */
    opened,
    /** Tap a message with a correction to open or close it */
    tap,
    /** The age of the big message */
    big: view.big,
    /** Not at the end of the newest message */
    moved: view.moved,
    /** Exactly at a message, not between two */
    isStill: view.isStill,
    /** The age of the message you just left with toMessage */
    cameFrom,
  };
}

export type Scrolling = ReturnType<typeof useScrolling>;
