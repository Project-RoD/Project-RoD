import { expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { Block, Space } from '../utils/floating_words';
import { useScrolling } from '../utils/use_scrolling';

type Finger = { absoluteY: number; velocityY?: number; canceled?: boolean };
type Pull = Record<'onBegin' | 'onActivate' | 'onUpdate' | 'onDeactivate' | 'onFinalize', (finger: Finger) => void>;
const mockFinger = { pull: null as Pull | null };
jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: (pull: Pull) => { mockFinger.pull = pull; },
  useTapGesture: () => {},
  useSimultaneousGestures: () => {},
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: () => {},
  scheduleOnUI: (run: () => void) => run(),
}));

// The springs that were started. On a phone with "reduce motion", a spring jumps to the end unless reduceMotion is "never"
const mockSprings: { velocity: number; reduceMotion?: string }[] = [];
jest.mock('react-native-reanimated', () => ({
  cancelAnimation: () => {},
  Easing: { bezier: () => {} },
  ReduceMotion: { Never: 'never' },
  useAnimatedReaction: () => {},
  useDerivedValue: (get: () => unknown) => ({ get }),
  useSharedValue: (first: unknown) => jest.requireActual<typeof import('react')>('react').useState(() => {
    let value = first;
    return { get: () => value, set: (next: unknown) => { value = next; } };
  })[0],
  withSpring: (to: number, how: typeof mockSprings[number]) => { mockSprings.push(how); return to; },
  withTiming: (to: number) => to,
}));

let mockCalm = false;
jest.mock('../utils/use_calm', () => ({ useCalm: () => mockCalm }));

// Given a conversation in Snakk, on a phone where the sky moves, and on one where it stands still
// When you swipe, and let go with some speed
// Then the words glide on with the speed of your finger on both
test.each([['moves', false], ['stands still', true]])('a swipe glides on when the sky %s', async (_sky, calm) => {
  mockCalm = calm;
  mockSprings.length = 0;
  const blocks = Array.from({ length: 30 }, (_, i): Block => ({ key: `${i}`, you: i % 2 === 0, fontSize: 41, height: 94, right: 200 }));
  const space: Space = { screenWidth: 390, top: 104, bottom: 566, lift: 0, raise: 0, waiting: false };
  let scrolling: ReturnType<typeof useScrolling>;
  function Words() {
    scrolling = useScrolling(true, () => false);
    return null;
  }
  await act(async () => createRoot().render(<Words />));
  scrolling!.show({ blocks, space });

  const { onBegin, onActivate, onUpdate, onDeactivate, onFinalize } = mockFinger.pull!;
  onBegin({ absoluteY: 200 });
  onActivate({ absoluteY: 207 });
  onUpdate({ absoluteY: 260 });
  onDeactivate({ absoluteY: 260, velocityY: 1500, canceled: false });
  onFinalize({ absoluteY: 260 });

  expect(mockSprings).toEqual([expect.objectContaining({ velocity: 1500, reduceMotion: 'never' })]);
});
