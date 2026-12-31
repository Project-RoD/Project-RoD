import { beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { StyleProp, StyleSheet, TextStyle } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import CorrectionsScreen from '../app/corrections';
import { colors } from '../constants/theme';
import { compare, SavedCorrection } from '../utils/corrections';
import { useHasNew } from '../utils/seen_corrections';

const mockRouter = { back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockChat: string | undefined;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    get router() { return mockRouter; },
    useNavigation: () => ({ getState: () => ({ routes: [{ name: '(tabs)' }, { name: 'chat' }, { name: 'corrections' }], index: 2 }) }),
    useLocalSearchParams: () => ({ chat: mockChat }),
    useFocusEffect: (onFocus: () => void) => useEffect(onFocus, [onFocus]),
  };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
const mockStorage = new Map<string, string>();
jest.mock('../utils/storage', () => ({
  readItem: async (key: string) => mockStorage.get(key) ?? null,
  saveItem: async (key: string, value: string) => { mockStorage.set(key, value); },
}));
const mockAsk = jest.fn<(chat: number | null) => Promise<SavedCorrection[]>>();
jest.mock('../utils/talk_api', () => ({ getCorrections: (chat: number | null) => mockAsk(chat) }));

const til = (messageId: number): SavedCorrection => (
  { messageId, said: 'Jeg skal butikken.', right: 'Jeg skal til butikken.', reason: 'You go to a place.' }
);
const onlyCapitals: SavedCorrection = { messageId: 90, said: 'hei', right: 'Hei!', reason: 'Capital letter.' };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockChat = '7';
});

async function show(screen = <CorrectionsScreen />) {
  const root = createRoot();
  await act(async () => { root.render(screen); });
  return root.container;
}
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
const tap = (screen: TestInstance, name: string) => act(async () => {
  screen.queryAll((e) => e.props.accessibilityRole === 'button' && words(e) === name)[0].props.onClick({ stopPropagation() {} });
});

// Given a chat with a mistake, and one where only a capital letter was missing
// When the list is opened from that chat
// Then it shows what you said, the right version with the new word coloured, and why. The capital letter isn't there
test('the list shows what you said, the right version and why', async () => {
  mockAsk.mockResolvedValue([onlyCapitals, til(3)]);
  const screen = await show();

  expect(mockAsk).toHaveBeenCalledWith(7);
  expect(words(screen)).toContain('Jeg skal butikken.Jeg skal til butikken.You go to a place.');
  expect(words(screen)).not.toContain('Capital letter.');
  const coloured = screen.queryAll((e) => (
    StyleSheet.flatten(e.props.style as StyleProp<TextStyle>)?.color === colors.correction
  ));
  expect(coloured.map((e) => words(e).trim())).toContain('til');
  expect(coloured.map((e) => words(e).trim())).not.toContain('butikken.');
});

// Given the list is opened from the profile, without a chat
// When it loads
// Then it asks for the corrections from all chats
test('without a chat, it shows all of them', async () => {
  mockChat = undefined;
  mockAsk.mockResolvedValue([til(3)]);
  await show();

  expect(mockAsk).toHaveBeenCalledWith(null);
});

// Given a chat where you haven't said anything yet
// When the list is opened
// Then it says that there are none, without asking the backend. The button leads to Snakk, in place of Skriv
test('no corrections yet', async () => {
  mockChat = 'new';
  const screen = await show();

  expect(words(screen)).toContain('Ingen rettelser ennå');
  expect(mockAsk).not.toHaveBeenCalled();
  await tap(screen, 'Snakk med RoD');
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(mockRouter.replace).toHaveBeenCalledWith('/talk');
});

// Given there is no connection
// When the list can't be fetched
// Then it says so calmly, and trying again works
test('trying again after a lost connection', async () => {
  mockAsk.mockRejectedValueOnce(new Error('No connection')).mockResolvedValueOnce([til(3)]);
  const screen = await show();
  expect(words(screen)).toContain('Fikk ikke hentet rettelsene');

  await tap(screen, 'Prøv igjen');

  expect(words(screen)).toContain('Jeg skal til butikken.');
});

/** If the lightbulb is on in a chat with these corrections */
async function isOn(...messages: SavedCorrection[]) {
  const seen: boolean[] = [];
  const look = (now: boolean) => { seen.push(now); };
  function Lightbulb() {
    look(useHasNew(Object.fromEntries(messages.map((one) => [one.messageId, compare(one)]))));
    return null;
  }
  await show(<Lightbulb />);
  return seen.at(-1);
}

// Given a new correction
// When the user looks at the list, and later gets another one
// Then the lightbulb is on, goes off, and comes on again
test('the lightbulb is on until you have looked at the list', async () => {
  expect(await isOn(til(203))).toBe(true);
  expect(await isOn(til(203), { ...onlyCapitals, messageId: 300 })).toBe(true);

  mockAsk.mockResolvedValue([til(203)]);
  await show();
  expect(await isOn(til(203))).toBe(false);
  expect(await isOn(til(203), { ...onlyCapitals, messageId: 300 })).toBe(false);
  expect(await isOn(til(203), til(205))).toBe(true);
});

// Given a correction in one chat, and a newer one in another chat
// When the user opens the list from the chat with the newer one
// Then the lightbulb is still on in the first chat. The list for all chats turns it off
test('looking at one chat does not hide what is new in another', async () => {
  const [inA, inB] = [til(400), til(500)];
  mockAsk.mockResolvedValue([inB]);
  await show();
  expect(await isOn(inB)).toBe(false);
  expect(await isOn(inA)).toBe(true);

  mockChat = undefined;
  mockAsk.mockResolvedValue([inB, inA]);
  await show();
  expect(await isOn(inA)).toBe(false);
});

// Given the list is still loading
// When the user leaves before anything is shown
// Then the correction is still new
test('a correction you never got to see is still new', async () => {
  let arrive = (_: SavedCorrection[]) => {};
  mockAsk.mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
  const root = createRoot();
  await act(async () => { root.render(<CorrectionsScreen />); });
  await act(async () => { root.unmount(); });
  await act(async () => { arrive([til(600)]); });

  expect(await isOn(til(600))).toBe(true);
});
