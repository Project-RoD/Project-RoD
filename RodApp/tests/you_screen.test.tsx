import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import YouScreen from '../app/(tabs)/you';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { navigate: (to: string) => mockNavigate(to) },
    useIsFocused: () => true,
    useFocusEffect: (onOpen: () => void) => useEffect(onOpen, [onOpen]),
  };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Path: 'Path' }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
const mockGetLevel = jest.fn<() => Promise<string>>();
const mockGetStreak = jest.fn<() => Promise<number>>();
jest.mock('../utils/talk_api', () => ({ getLevel: () => mockGetLevel(), getStreak: () => mockGetStreak() }));

let root: ReturnType<typeof createRoot>;
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
const text = () => words(root.container);
const open = () => act(async () => {
  root = createRoot();
  root.render(<YouScreen />);
});

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.clearAllMocks();
  mockGetLevel.mockResolvedValue('A2');
  mockGetStreak.mockResolvedValue(12);
});
afterEach(() => act(async () => { root.unmount(); }));

// Given no connection the first time Deg opens
// When it opens
// Then it leaves out the level and the number of days, instead of making something up
// (This one is first, because the app remembers the level once it has it)
test('Deg without a connection', async () => {
  mockGetLevel.mockRejectedValue(new Error('No connection'));
  mockGetStreak.mockRejectedValue(new Error('No connection'));
  await open();

  expect(text()).not.toMatch(/nivået ditt|A1|\d/);
  expect(text()).toContain('Dager på radRettelserSamtalerInnstillinger');
});

// Given someone at A2 who has practised 12 days in a row
// When they open Deg
// Then it shows both. The dots stop at seven, but the number doesn't
test('Deg shows your level and days in a row', async () => {
  await open();

  expect(text()).toContain('A2nivået ditt');
  expect(text()).toContain('Dager på rad12');
});

// Given Deg is open
// When you finish practising for today
// Then the number goes up by itself
test('the days in a row follow along', async () => {
  await open();
  mockGetStreak.mockResolvedValue(13);

  await act(async () => { DeviceEventEmitter.emit('streakUpdate'); });

  expect(text()).toContain('Dager på rad13');
});

// Given Deg
// When you tap a row
// Then the right screen opens. Rettelser without a chat means the ones from all chats
test.each([
  ['Rettelser', '/corrections'], ['Samtaler', '/chats'], ['Innstillinger', '/settings'],
])('%s opens %s', async (title, screen) => {
  await open();
  const row = root.container.queryAll((e) => e.props.accessibilityRole === 'button' && words(e) === title)[0];

  await act(async () => { row.props.onClick({ stopPropagation() {} }); });

  expect(mockNavigate.mock.calls).toEqual([[screen]]);
});
