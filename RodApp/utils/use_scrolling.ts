import { useCallback, useMemo, useState } from 'react';
import { PanGestureConfig, usePanGesture } from 'react-native-gesture-handler';
import {
  Easing, useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { Block, drag, NEWEST, Place, placeMessages, Scroll, settle, Space } from './floating_words';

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
    };
  });
  return places;
}

/** Moves the words in Snakk: with your finger, and by themselves when somebody says something. */
export function useScrolling(canScroll: boolean) {
  const calm = useReducedMotion();
  const layout = useSharedValue<Layout | null>(null);
  const scroll = useSharedValue<Scroll>(NEWEST);
  const late = useSharedValue<Places>({});
  const part = useSharedValue(0);
  const finger = useSharedValue<{ y: number; from: Scroll } | null>(null);

  const [view, setView] = useState({ big: 0, moved: false });
  const [cameFrom, setCameFrom] = useState(0);

  const places = useDerivedValue(() => {
    const now = layout.get();
    return now ? placesNow(now, scroll.get(), late.get(), part.get()) : {};
  });

  // Everything glides from where it is to its new place. A new message starts in its own place, so it never slides over the others
  const glideTo = useCallback((nextLayout: Layout, nextScroll: Scroll) => {
    'worklet';
    const before = layout.get();
    const seen = before && !calm ? placesNow(before, scroll.get(), late.get(), part.get()) : {};
    const goals = placesNow(nextLayout, nextScroll, {}, 0);
    const nextLate: Places = {};
    for (const key in goals) {
      const [old, goal] = [seen[key], goals[key]];
      if (old) {
        nextLate[key] = {
          left: old.left - goal.left, top: old.top - goal.top, scale: old.scale - goal.scale, depth: old.depth - goal.depth,
        };
      }
    }
    layout.set(nextLayout);
    scroll.set(nextScroll);
    late.set(nextLate);
    part.set(1);
    part.set(withTiming(0, SLIDE));
  }, [calm, layout, scroll, late, part]);

  // The same object every time, so the pull isn't set up again each time you pass a message
  const pull = useMemo((): PanGestureConfig => ({
    enabled: canScroll,
    activeOffsetY: [-START_AFTER, START_AFTER],
    onActivate: (e) => {
      'worklet';
      finger.set({ y: e.absoluteY, from: scroll.get() });
    },
    onUpdate: (e) => {
      'worklet';
      const [now, last] = [layout.get(), finger.get()];
      if (!now || !last) return;
      scroll.set(drag(scroll.get(), e.absoluteY - last.y, now.blocks, now.space));
      finger.set({ ...last, y: e.absoluteY });
    },
    onFinalize: () => {
      'worklet';
      const [now, last] = [layout.get(), finger.get()];
      finger.set(null);
      if (now && last && !now.space.waiting) glideTo(now, settle(scroll.get(), last.from, now.blocks, now.space));
    },
  }), [canScroll, glideTo, layout, scroll, finger]);
  const gesture = usePanGesture(pull);

  // The colours and the buttons only need to know when you pass a message
  useAnimatedReaction(
    () => {
      const { age, inside } = scroll.get();
      return { big: Math.max(0, Math.round(age)), moved: age > 0.02 || inside > 2 };
    },
    (now, before) => {
      if (before && (now.big !== before.big || now.moved !== before.moved)) scheduleOnRN(setView, now);
    },
  );

  /** Call this when the conversation or the space for it changes. */
  const show = (next: Layout) => {
    scheduleOnUI(() => {
      'worklet';
      glideTo(next, next.space.waiting ? NEWEST : scroll.get());
    });
  };

  const toNewest = () => {
    setCameFrom(view.big);
    scheduleOnUI(() => {
      'worklet';
      const now = layout.get();
      if (now) glideTo(now, NEWEST);
    });
  };

  return {
    gesture, places, show, toNewest,
    /** The age of the big message */
    big: view.big,
    /** Not at the end of the newest message */
    moved: view.moved,
    /** The age of the message you just left with toNewest */
    cameFrom,
  };
}

export type Scrolling = ReturnType<typeof useScrolling>;
