import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, ComponentType } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import ChatsScreen from '../app/chats';
import CorrectionsScreen from '../app/corrections';
import { goBack } from '../utils/conversation_routes';

// The screens on top of each other, as in the real app. The last one is the one you see
let mockScreens: string[] = [];
jest.mock('expo-router', () => ({
  router: {
    canGoBack: () => mockScreens.length > 1,
    back: () => { mockScreens.pop(); },
    replace: (screen: string) => { mockScreens.splice(-1, 1, screen.slice(1)); },
  },
  useNavigation: () => ({
    getState: () => ({ routes: mockScreens.map((name) => ({ name })), index: mockScreens.length - 1 }),
  }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
jest.mock('../utils/talk_api', () => ({ getCorrections: async () => [], getChats: async () => [] }));
jest.mock('../utils/current_chat', () => ({}));
jest.mock('../utils/seen_corrections', () => ({ markSeen: () => {} }));

let root: ReturnType<typeof createRoot>;
beforeEach(() => { root = createRoot(); });
afterEach(() => act(async () => { root.unmount(); }));

const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);

// Given an empty list of corrections or chats, opened from Skriv or from Deg
// When you choose to talk with RoD, and then leave Snakk with X or the phone's own back button
// Then you are back in the menu, where you came from. It must never be replaced, or Android closes the app
test.each<[string, string, ComponentType, string[]]>([
  ['Rettelser', 'Skriv', CorrectionsScreen, ['(tabs)', 'chat', 'corrections']],
  ['Rettelser', 'Deg', CorrectionsScreen, ['(tabs)', 'corrections']],
  ['Samtaler', 'Skriv', ChatsScreen, ['(tabs)', 'chat', 'chats']],
  ['Samtaler', 'Deg', ChatsScreen, ['(tabs)', 'chats']],
])('from an empty %s, opened from %s, to Snakk and back', async (_list, _from, Screen, screens) => {
  mockScreens = screens;
  await act(async () => { root.render(<Screen />); });
  const talk = root.container.queryAll((e) => e.props.accessibilityRole === 'button' && words(e) === 'Snakk med RoD')[0];

  await act(async () => { talk.props.onClick({ stopPropagation() {} }); });
  expect(mockScreens).toEqual(['(tabs)', 'talk']);

  goBack();
  expect(mockScreens).toEqual(['(tabs)']);
});
