import { beforeEach, expect, jest, test } from '@jest/globals';
import appSettings from '../app.json';
import { allTexts, firstLaunch } from '../constants/texts';
import { longDate, publishedText, whenText } from '../utils/dates';

const mockPhone = { saved: {} as Record<string, string> };
jest.mock('../utils/storage', () => ({
  readItem: async (key: string) => mockPhone.saved[key] ?? null,
  saveItem: async (key: string, value: string) => { mockPhone.saved[key] = value; },
}));
const mockSaveLevel = jest.fn<() => Promise<void>>();
jest.mock('../utils/talk_api', () => ({ getLevel: async () => 'A1', saveLevel: () => mockSaveLevel() }));
jest.mock('../utils/use_on_open', () => ({ useOnOpen: () => {} }));

const { norwegian, english } = allTexts;

beforeEach(() => {
  mockPhone.saved = {};
  mockSaveLevel.mockReset().mockResolvedValue(undefined);
});

/** Every text with the way to it, such as ["menu.home", "Hjem"]. A text with a number in it is tried with 1 and 2. */
function everyText(texts: unknown, path = ''): [string, unknown][] {
  if (typeof texts === 'function') return [1, 2].map((n) => [`${path}(${n})`, texts(n, 'mai')]);
  if (typeof texts !== 'object' || texts === null) return [[path, texts]];
  return Object.entries(texts).flatMap(([name, inside]) => everyText(inside, path ? `${path}.${name}` : name));
}

// The same in both languages: names, and what is said in Norwegian. Some months are also written the same way
const SAME = /^(talk\.title|talk\.greeting\.text|talk\.rodSaid|write\.articleQuestion|write\.send|home\.hello|news\.nynorsk|ordle\.title|ordle\.start|dates\.longMonths\.\d+)$/;

// Given all the texts in the app
// When one of them is missing in a language, or was never translated
// Then this fails and says which one
test('every text exists in both languages', () => {
  const inNorwegian = everyText(norwegian);
  const inEnglish = new Map(everyText(english));

  expect([...inEnglish.keys()].sort()).toEqual(inNorwegian.map(([path]) => path).sort());
  expect([...inEnglish].filter(([, text]) => typeof text !== 'string' || !text)).toEqual([]);
  expect(inNorwegian.filter(([path, text]) => text === inEnglish.get(path) && !SAME.test(path))).toEqual([]);
});

// Given all the English texts, also the one the phone shows when it asks for the microphone
// When one of them is spelled the British way, such as "practise" or "colour"
// Then this fails and shows it, because the app uses American English
test('the English is American', () => {
  const british = /practis|colour|favour|neighbour|behaviour|centre|grey|towards|learnt|cancelled|(organ|real|recogn|apolog|memor)is[ei]/i;
  const texts = [...everyText(english), ...everyText(firstLaunch), ...everyText(appSettings)];

  expect(texts.length).toBeGreaterThan(100);
  expect(texts.filter(([, text]) => british.test(String(text)))).toEqual([]);
});

// Given one or more of something
// When the app says how many
// Then it is right in both languages
test('one and many', () => {
  expect([1, 3].map(english.ordle.used)).toEqual(['One try used', 'Three tries used']);
  expect([1, 3].map(english.ordle.solved)).toEqual(['You got it in one try.', 'You got it in three tries.']);
  expect([1, 5].map(english.home.daysInARow)).toEqual(['1 day in a row', '5 days in a row']);
  expect([1, 3].map(norwegian.ordle.used)).toEqual(['Ett forsøk brukt', 'Tre forsøk brukt']);
});

// Given the same dates
// When they are shown in Norwegian and in English
// Then they are written the way people write them in that language
test('dates in both languages', () => {
  const now = new Date(2026, 11, 29, 12, 0);
  const morning = new Date(2026, 11, 29, 7, 40);
  const may = new Date(2026, 4, 17);
  const show = ({ dates }: typeof norwegian) => [
    longDate(now, dates), publishedText(morning, dates, now), whenText(morning, dates, now), publishedText(may, dates, now),
    whenText(may, dates, now), whenText(new Date(2025, 4, 17), dates, now),
  ];

  expect(show(norwegian)).toEqual(['Tirsdag 29. desember', 'i dag 07.40', '07.40', '17. mai', '17. mai', 'mai 2025']);
  expect(show(english)).toEqual(['Tuesday, December 29', 'today 07:40', '07:40', 'May 17', 'May 17', 'May 2025']);
});

// Given a new user, before we know their level
// When they pick one
// Then they are told what happens to the language
test('the first launch says that the app is in Norwegian from A2', () => {
  expect(firstLaunch.note).toContain('From A2, the whole app is in Norwegian.');
});

// Loads the code from scratch, like opening the app again
function openApp() {
  jest.resetModules();
  return {
    ...jest.requireActual<typeof import('../utils/use_level')>('../utils/use_level'),
    ...jest.requireActual<typeof import('../utils/shown_level')>('../utils/shown_level'),
  };
}

// Given someone who changed to A1
// When they open the app again, maybe without a connection
// Then it knows the level from the start, so it opens in English right away
test('the app opens in the right language', async () => {
  await openApp().changeLevel('A1');
  const again = openApp();
  expect(again.getShownLevel()).toBeUndefined();

  await again.loadLastLevel();

  expect(again.getShownLevel()).toBe('A1');
});

// Given someone at A2 without a connection
// When they try to change to A1, and it can't be saved
// Then the old level comes back, also the next time they open the app
test('a level that was not saved does not change the language', async () => {
  await openApp().changeLevel('A2');
  const app = openApp();
  await app.loadLastLevel();
  mockSaveLevel.mockRejectedValue(new Error('No connection'));

  await expect(app.changeLevel('A1')).rejects.toThrow();
  expect(app.getShownLevel()).toBe('A2');

  const again = openApp();
  await again.loadLastLevel();
  expect(again.getShownLevel()).toBe('A2');
});
