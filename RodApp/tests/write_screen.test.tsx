import { beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import WriteScreen from '../app/chat';
import { compare, Correction } from '../utils/corrections';
import type { useWriting } from '../utils/use_writing';

const mockRouter = {
  replace: jest.fn(), push: jest.fn(), back: jest.fn(), hasHistory: true, canGoBack: () => mockRouter.hasHistory,
};
jest.mock('expo-router', () => ({ get router() { return mockRouter; } }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: 'View', Text: 'Text' }, useReducedMotion: () => false, cubicBezier: () => 'ease',
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
let mockHasNew = false;
jest.mock('../utils/seen_corrections', () => ({ useHasNew: () => mockHasNew }));

const mockVoice = { isOn: false, toggle: jest.fn(), read: jest.fn(), stop: jest.fn() };
jest.mock('../utils/use_voice', () => ({ useVoice: () => mockVoice }));
let mockCorrections: Record<number, Correction | null> = {};
jest.mock('../utils/use_corrections', () => ({ useCorrections: () => mockCorrections }));
let mockWriting: ReturnType<typeof useWriting>;
jest.mock('../utils/use_writing', () => ({ useWriting: () => mockWriting }));

const yours = { key: 'b', you: true, text: 'Ja, brunost' };
beforeEach(() => {
  jest.clearAllMocks();
  mockRouter.hasHistory = true;
  mockVoice.isOn = false;
  mockCorrections = {};
  mockHasNew = false;
  mockWriting = {
    phase: 'ready', chat: null, draft: '', waiting: false, canSend: true,
    messages: [{ key: 'a', you: false, text: 'Kjøpte du noe?', translation: 'Did you buy anything?' }, yours],
    write: jest.fn(), send: jest.fn(), sendAgain: jest.fn(), load: async () => {},
  };
});

async function show() {
  const root = createRoot();
  await act(async () => { root.render(<WriteScreen />); });
  return root.container;
}
const named = (screen: TestInstance, name: string) => screen.queryAll((e) => e.props.accessibilityLabel === name);
const tap = (e: TestInstance) => act(async () => { e.props.onClick?.({ stopPropagation() {} }); });
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);

// Given an empty field
// When the user taps the round button
// Then Snakk takes the place of Skriv, so going back still leads to where the conversation was opened
test('the round button goes to Snakk when the field is empty', async () => {
  const screen = await show();
  expect(named(screen, 'Send')).toHaveLength(0);

  await tap(named(screen, 'Snakk med RoD')[0]);

  expect(mockRouter.replace).toHaveBeenCalledWith('/talk');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

// Given text in the field
// When the user taps the round button
// Then it is sent. While RoD answers, the button is off
test('the round button sends when there is text', async () => {
  mockWriting = { ...mockWriting, draft: 'Hei' };
  const screen = await show();
  expect(named(screen, 'Snakk med RoD')).toHaveLength(0);
  await tap(named(screen, 'Send')[0]);
  expect(mockWriting.send).toHaveBeenCalledTimes(1);

  mockWriting = { ...mockWriting, waiting: true, canSend: false };
  expect(named(await show(), 'Send')[0].props.accessibilityState.disabled).toBe(true);
});

// Given a message that wasn't sent
// When the user taps "Prøv igjen", or the message itself
// Then it is sent again. A message that was sent does nothing
test('tap a message that was not sent to send it again', async () => {
  const again = { ...yours, notSent: true };
  mockWriting = { ...mockWriting, messages: [again] };
  const screen = await show();
  const [button] = screen.queryAll((e) => e.props.accessibilityRole === 'button' && words(e) === 'Ikke sendt. Prøv igjen');
  await tap(button);
  expect(mockWriting.sendAgain).toHaveBeenCalledWith(again);

  mockWriting = { ...mockWriting, messages: [yours] };
  expect(words(await show())).not.toContain('Ikke sendt');
});

// Given a reply at A1, and a reply without a translation
// When they are shown
// Then the English stands under the Norwegian, softer, and only where there is one
test('the translation stands under the Norwegian', async () => {
  const screen = await show();
  const [english] = screen.queryAll((e) => e.props.accessibilityLanguage === 'en');

  expect(words(english)).toBe('Did you buy anything?');
  expect(StyleSheet.flatten(english.props.style)).toMatchObject({ color: '#B9BDC6', fontSize: 16, lineHeight: 23 });

  mockWriting = { ...mockWriting, messages: [{ key: 'a', you: false, text: 'Hei', translation: null }] };
  expect((await show()).queryAll((e) => e.props.accessibilityLanguage === 'en')).toHaveLength(0);
});

// Given the voice button at the top
// When someone uses a screen reader
// Then it says what it does, and whether it is on
test.each([true, false])('the voice button says if it is on (%s)', async (isOn) => {
  mockVoice.isOn = isOn;
  const [button] = named(await show(), 'RoD, les svarene høyt');

  expect(button.props.accessibilityState.checked).toBe(isOn);
  await tap(button);
  expect(mockVoice.toggle).toHaveBeenCalledTimes(1);
});

// Given a conversation that was opened from somewhere in the app
// When the user taps the back arrow
// Then they go back there. If there is nowhere to go back to, they get to Hjem
test('the back arrow goes to where the conversation was opened', async () => {
  await tap(named(await show(), 'Tilbake')[0]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(mockRouter.replace).not.toHaveBeenCalled();

  mockRouter.hasHistory = false;
  await tap(named(await show(), 'Tilbake')[0]);
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});

// Given two messages, and a correction for the first one
// When the user taps that message, and then taps it again
// Then it shows the right version and the reason, and goes back. The other message does nothing
test('tap a message with a mistake to see the right version', async () => {
  const wrong = 'Jeg skal butikken', right = 'Jeg skal til butikken';
  mockWriting = { ...mockWriting, messages: [{ key: 'a', id: 3, you: true, text: wrong }, { ...yours, id: 5 }] };
  mockCorrections = { 3: compare({ said: wrong, right, reason: 'You go to a place.' }) };
  const screen = await show();
  const reasonIsHidden = () => screen.queryAll((e) => (
    e.props.accessibilityElementsHidden === true && words(e) === 'You go to a place.'
  )).length === 1;
  expect(named(screen, `Du: ${yours.text}`)).toHaveLength(1);
  expect(reasonIsHidden()).toBe(true);

  await tap(named(screen, `Du, med en rettelse: ${wrong}`)[0]);
  expect(reasonIsHidden()).toBe(false);

  await tap(named(screen, `Riktig: ${right}`)[0]);
  expect(named(screen, `Du, med en rettelse: ${wrong}`)).toHaveLength(1);
  expect(reasonIsHidden()).toBe(true);
});

// Given a chat with a new correction
// When the user looks at the lightbulb, and taps it
// Then it says that there is a new one, and opens the list for this chat
test('the lightbulb opens the corrections of this chat', async () => {
  expect(named(await show(), 'Rettelser')).toHaveLength(1);

  mockHasNew = true;
  mockWriting = { ...mockWriting, chat: { key: 'k', conversationId: 7, article: null, lastUsed: 0 } };
  await tap(named(await show(), 'Rettelser, du har en ny')[0]);

  expect(mockRouter.push).toHaveBeenCalledWith('/corrections?chat=7');
});
