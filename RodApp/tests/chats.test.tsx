import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import ChatsScreen from '../app/chats';
import { allTexts } from '../constants/texts';
import { groupOf, whenText } from '../utils/dates';
import type { SavedChat } from '../utils/talk_api';

const mockRouter = { back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ get router() { return mockRouter; }, useNavigation: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
const mockChat = { openChat: jest.fn(async (_id: number) => {}), startNewChat: jest.fn(async () => {}) };
jest.mock('../utils/current_chat', () => ({
  openChat: (id: number) => mockChat.openChat(id), startNewChat: () => mockChat.startNewChat(),
}));
const mockApi = {
  getChats: jest.fn<() => Promise<SavedChat[]>>(),
  renameChat: jest.fn<(id: number, name: string) => Promise<void>>(),
};
jest.mock('../utils/talk_api', () => ({
  getChats: () => mockApi.getChats(), renameChat: (id: number, name: string) => mockApi.renameChat(id, name),
}));

const NOW = new Date(2026, 11, 31, 20, 0);
const chat = (id: number, title: string | null, lastUsed: Date): SavedChat => ({ id, title, lastMessage: `Slutt på ${title}`, lastUsed });
const CHATS = [
  chat(3, 'Brunost', new Date(2026, 11, 31, 18, 40)),
  chat(2, 'Sykkel', new Date(2026, 11, 28, 9, 5)),
  chat(1, 'Fotball', new Date(2026, 11, 18, 12, 0)),
];

let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockApi.getChats.mockResolvedValue(CHATS);
  mockApi.renameChat.mockReset().mockResolvedValue();
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

async function show() {
  root = createRoot();
  await act(async () => { root.render(<ChatsScreen />); });
  return root.container;
}
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
const named = (screen: TestInstance, name: RegExp | string) => screen.queryAll((e) => {
  const label = e.props.accessibilityLabel as string | undefined;
  return !!label && (typeof name === 'string' ? label === name : name.test(label));
})[0];
const tap = (e: TestInstance) => act(async () => { e.props.onClick({ stopPropagation() {} }); });
const button = (screen: TestInstance, text: string) => (
  screen.queryAll((e) => e.props.accessibilityRole === 'button' && words(e) === text)[0]
);
/** Opens the name of a chat, and writes a new one */
const write = async (screen: TestInstance, chatName: string, name: string) => {
  if (!named(screen, 'Ferdig')) await tap(named(screen, 'Gi samtaler nytt navn'));
  await tap(named(screen, `Gi nytt navn: ${chatName}`));
  await act(async () => { named(screen, 'Navn på samtalen').props.onChangeText(name); });
};

// Given chats from today, this week and before that
// When the list opens
// Then each is in its own group, with a time, a day or a date
test('chats are in groups, with the last message and when it was', async () => {
  expect(words(await show())).toContain(
    'I dagBrunostSlutt på Brunost18.40Denne ukaSykkelSlutt på Sykkelman.TidligereFotballSlutt på Fotball18. des.',
  );
});

// Given chats at the edges of a day, a week and a year
// When the app says when they were
// Then midnight is a new day, the same weekday a week ago is a date, and last year is shown with the year
test('when a chat was', () => {
  const { dates } = allTexts.norwegian;
  const when = (date: Date) => `${groupOf(date, NOW)} ${whenText(date, dates, NOW)}`;

  expect(when(new Date(2026, 11, 31, 0, 1))).toBe('today 00.01');
  expect(when(new Date(2026, 11, 30, 23, 59))).toBe('thisWeek ons.');
  expect(when(new Date(2026, 11, 25))).toBe('thisWeek fre.');
  expect(when(new Date(2026, 11, 24))).toBe('earlier 24. des.');
  expect(when(new Date(2025, 10, 27))).toBe('earlier nov. 2025');
});

// Given the list of chats
// When you tap one, or the plus
// Then that chat opens in Skriv, or a new one does
test('open a chat, or start a new one', async () => {
  const screen = await show();

  await tap(named(screen, /^Sykkel/));
  expect(mockChat.openChat).toHaveBeenCalledWith(2);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/chat');

  await tap(named(screen, 'Ny samtale'));
  expect(mockChat.startNewChat).toHaveBeenCalledTimes(1);
  expect(mockRouter.dismissTo).toHaveBeenCalledTimes(2);
});

// Given you are giving chats new names
// When you write one and tap the check mark
// Then the new name is there at once, and saved. Tapping a chat didn't open it
test('give a chat a new name', async () => {
  const screen = await show();
  await write(screen, 'Sykkel', ' Blå sykkel ');
  await tap(named(screen, 'Ferdig'));

  expect(mockApi.renameChat.mock.calls).toEqual([[2, 'Blå sykkel']]);
  expect(words(screen)).toContain('Blå sykkel');
  expect(mockChat.openChat).not.toHaveBeenCalled();
});

// Given you delete the whole name, or don't change it
// When you go on to another chat
// Then the chat keeps its old name
test('an empty name keeps the old one', async () => {
  const screen = await show();
  await write(screen, 'Sykkel', '  ');
  await write(screen, 'Fotball', 'Fotball');
  await tap(named(screen, 'Ferdig'));

  expect(mockApi.renameChat).not.toHaveBeenCalled();
  expect(words(screen)).toContain('Sykkel');
});

// Given you are in the middle of a new name
// When you leave the screen
// Then the name is saved
test('a half finished name is saved when you leave', async () => {
  const screen = await show();
  await write(screen, 'Sykkel', 'Blå sykkel');
  await act(async () => { root.unmount(); });

  expect(mockApi.renameChat).toHaveBeenCalledWith(2, 'Blå sykkel');
});

// Given there is no connection
// When a new name can't be saved
// Then it stays, and says that it isn't saved. Tap to try again
test('a name that could not be saved can be tried again', async () => {
  mockApi.renameChat.mockRejectedValueOnce(new Error('No connection'));
  const screen = await show();
  await write(screen, 'Sykkel', 'Blå sykkel');
  await tap(named(screen, 'Ferdig'));
  expect(words(screen)).toContain('Blå sykkelIkke lagret. Prøv igjen');

  await tap(button(screen, 'Ikke lagret. Prøv igjen'));

  expect(mockApi.renameChat).toHaveBeenCalledTimes(2);
  expect(words(screen)).not.toContain('Ikke lagret.');
});

// Given no chats, or no connection
// When the list opens
// Then it says so calmly. With nothing in the list, there is no pen
test('no chats yet, and no connection', async () => {
  mockApi.getChats.mockResolvedValueOnce([]);
  const empty = await show();
  expect(words(empty)).toContain('Ingen samtaler ennå');
  expect(named(empty, 'Gi samtaler nytt navn')).toBeUndefined();
  expect(named(empty, 'Ny samtale')).toBeDefined();
  await act(async () => { root.unmount(); });

  mockApi.getChats.mockRejectedValueOnce(new Error('No connection'));
  const failed = await show();
  expect(words(failed)).toContain('Fikk ikke hentet samtalene');
  await tap(button(failed, 'Prøv igjen'));
  expect(words(failed)).toContain('Brunost');
});

// Given a new chat that has no title yet
// When you see it in the list, and start to give it a name
// Then it's called "Ny samtale", but you don't have to delete that first
test('a chat without a title is a new chat', async () => {
  mockApi.getChats.mockResolvedValue([chat(4, null, NOW)]);
  const screen = await show();
  expect(words(screen)).toContain('I dagNy samtale');

  await tap(named(screen, 'Gi samtaler nytt navn'));
  await tap(named(screen, 'Gi nytt navn: Ny samtale'));
  expect(named(screen, 'Navn på samtalen').props.value).toBe('');
  await tap(named(screen, 'Ferdig'));

  expect(mockApi.renameChat).not.toHaveBeenCalled();
  expect(words(screen)).toContain('Ny samtale');
});
