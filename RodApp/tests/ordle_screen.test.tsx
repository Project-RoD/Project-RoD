import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import OrdleScreen from '../app/ordle';
import { wordOf } from '../utils/ordle';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { router: {}, useFocusEffect: (onOpen: () => void) => useEffect(onOpen, [onOpen]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View', Text: 'Text' } }));
jest.mock('../components/Sky', () => ({ Sky: () => null }));
const mockStorage = new Map<string, string>();
jest.mock('../utils/storage', () => ({
  readItem: async (key: string) => mockStorage.get(key) ?? null,
  saveItem: async (key: string, value: string) => { mockStorage.set(key, value); },
}));
const mockSavePractice = jest.fn<() => Promise<void>>();
jest.mock('../utils/talk_api', () => ({ savePractice: () => mockSavePractice() }));

// Every test gets a day of its own, so it starts with an empty game
let date = 0;
const today = () => `2027-03-${String(date).padStart(2, '0')}`;
beforeEach(() => {
  date++;
  jest.useFakeTimers({ now: new Date(2027, 2, date, 12, 0) });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockSavePractice.mockReset().mockResolvedValue();
});

let root: ReturnType<typeof createRoot>;
const close = () => act(async () => { root.unmount(); });
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
async function openOrdle() {
  root = createRoot();
  await act(async () => { root.render(<OrdleScreen />); });
  const labels = () => root.container.queryAll((e) => !!e.props.accessibilityLabel).map((e) => e.props.accessibilityLabel as string);
  const press = (key: string) => act(async () => {
    root.container.queryAll((e) => (
      e.props.accessibilityRole === 'button' && new RegExp(`^${key}(,|$)`).test(e.props.accessibilityLabel)
    ))[0].props.onClick({ stopPropagation() {} });
  });
  return {
    text: () => words(root.container),
    attempt: (number: number) => labels().find((label) => label.startsWith(`Forsøk ${number}:`)),
    press,
    guess: async (word: string) => {
      for (const letter of word) await press(letter);
      await press('Prøv ordet');
    },
  };
}
const saveGame = (word: string, guesses: string[] = [], day = today()) => (
  mockStorage.set('rod_ordle_v1', JSON.stringify({ day, word, guesses, isCounted: false }))
);

// Given a game with one guess, and the app was closed
// When Ordle opens again the same day
// Then the guess is still there, and the next one is saved too
test('the guesses are saved', async () => {
  saveGame('KVELD', ['SKOLE']);
  const ordle = await openOrdle();
  expect(ordle.attempt(1)).toBe(
    'Forsøk 1: S, ikke i ordet. K, feil plass. O, ikke i ordet. L, riktig plass. E, feil plass.',
  );

  await ordle.guess('KJOLE');

  expect(JSON.parse(mockStorage.get('rod_ordle_v1')!)).toMatchObject({ day: today(), guesses: ['SKOLE', 'KJOLE'] });
});

// Given a game from yesterday
// When Ordle opens today
// Then the board is empty and there is a new word
test('a new day starts a new game', async () => {
  saveGame('KVELD', ['SKOLE'], '2027-02-28');
  const ordle = await openOrdle();
  expect(ordle.attempt(1)).toBe('Forsøk 1: ');

  await ordle.guess(wordOf(today()));

  expect(ordle.text()).toContain('Du klarte det på ett forsøk.');
});

// Given two guesses
// When the third one is right
// Then it says so, counts as practice, and you can't guess any more
test('solving it', async () => {
  saveGame('KVELD', ['SKOLE', 'KJOLE']);
  const ordle = await openOrdle();
  await ordle.guess('KVELD');

  expect(ordle.text()).toContain('Kveld! Du klarte det på tre forsøk.');
  expect(mockSavePractice).toHaveBeenCalledTimes(1);

  await ordle.press('S');
  expect(ordle.attempt(4)).toBe('Forsøk 4: ');
});

// Given five wrong guesses
// When the last one is wrong too
// Then it tells you the word, and it still counts as practice
test('losing it', async () => {
  saveGame('KVELD', ['SKOLE', 'KJOLE', 'SKOLE', 'KJOLE', 'SKOLE']);
  const ordle = await openOrdle();
  await ordle.guess('KJOLE');

  expect(ordle.text()).toContain('Ordet var «kveld». Nytt ord i morgen.');
  expect(mockSavePractice).toHaveBeenCalledTimes(1);
});

// Given a finished game, but no connection to count it as practice
// When Ordle is opened again the same day
// Then it's counted then, and only once
test('practice that could not be saved is saved later', async () => {
  mockSavePractice.mockRejectedValueOnce(new Error('No connection'));
  saveGame('KVELD');
  await (await openOrdle()).guess('KVELD');
  await close();

  await openOrdle();
  await close();
  await openOrdle();

  expect(mockSavePractice).toHaveBeenCalledTimes(2);
});

// Given five letters that aren't a word, or only four letters
// When you try them
// Then no guess is used. It says that it doesn't know the word, until you change it
test('something that is not a word does not use a guess', async () => {
  saveGame('KVELD');
  const ordle = await openOrdle();
  await ordle.guess('SKOL');
  expect(ordle.text()).toContain('Fylt rute: riktig plass. Hvit ramme: feil plass.');

  await ordle.press('X');
  await ordle.press('Prøv ordet');
  expect(ordle.text()).toContain('Det ordet kjenner jeg ikke. Prøv et annet.');
  expect(ordle.attempt(1)).toBe('Forsøk 1: S K O L X');

  await ordle.press('Slett bokstav');
  expect(ordle.text()).not.toContain('Det ordet kjenner jeg ikke');
  await ordle.press('E');
  await ordle.press('Prøv ordet');
  expect(ordle.attempt(1)).toContain('S, ikke i ordet.');
});
