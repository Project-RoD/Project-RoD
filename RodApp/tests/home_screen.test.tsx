import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import HomeScreen from '../app/(tabs)/index';
import type { Game } from '../utils/ordle';
import type { Article } from '../utils/talk_api';
import { NewsProvider, useNews } from '../utils/use_news';

let mockOpen: (() => void)[] = [];
const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { navigate: (to: string) => mockNavigate(to) },
    useFocusEffect: (onOpen: () => void) => useEffect(() => {
      mockOpen.push(onOpen);
      onOpen();
    }, [onOpen]),
  };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' } }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
let mockGame: Game;
jest.mock('../utils/use_ordle', () => ({ useOrdle: () => ({ game: mockGame }) }));
const mockApi = {
  getNews: jest.fn<() => Promise<Article[]>>(),
  getLevel: jest.fn<() => Promise<string>>(),
  getStreak: jest.fn<() => Promise<number>>(),
};
jest.mock('../utils/talk_api', () => ({
  getNews: () => mockApi.getNews(), getLevel: () => mockApi.getLevel(), getStreak: () => mockApi.getStreak(),
}));

const article = (title: string, level: string | null, language: string | null = null): Article => (
  { title, level, language, link: title, summary: '', picture: null, smallPicture: null, published: null }
);
const NEWS = [article('Nyest', null), article('Vanskelig', 'B1'), article('Lett', 'A2'), article('Lett, men eldre', 'A2')];

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 29, 23, 50) });
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockOpen = [];
  mockGame = { day: '2026-12-29', word: 'KVELD', guesses: [], isCounted: false };
  mockApi.getNews.mockResolvedValue(NEWS);
  mockApi.getLevel.mockResolvedValue('A2');
  mockApi.getStreak.mockResolvedValue(5);
});

let root: ReturnType<typeof createRoot>;
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
let news: ReturnType<typeof useNews>;
const setNews = (now: typeof news) => { news = now; };
function WhatMedierShows() {
  setNews(useNews());
  return null;
}
async function openHjem() {
  root = createRoot();
  await act(async () => { root.render(<NewsProvider><HomeScreen /><WhatMedierShows /></NewsProvider>); });
  const find = (role: string, name: string) => root.container.queryAll((e) => (
    e.props.accessibilityRole === role && (e.props.accessibilityLabel === name || words(e).startsWith(name))
  ))[0];
  return {
    text: () => words(root.container),
    has: (role: string, name: string) => !!find(role, name),
    tap: (name: string) => act(async () => { find('button', name).props.onClick({ stopPropagation() {} }); }),
  };
}

// Given someone at each level
// When Hjem opens
// Then it shows the newest article at that level. A1 gets A2, and with none at the level it's just the newest
test.each([
  ['A1', 'NewsLettA2'], ['A2', 'NyheterLettA2'], ['B1', 'NyheterVanskeligB1'], ['C1', 'NyheterNyest'],
])('the news on Hjem fits %s', async (level, shown) => {
  mockApi.getLevel.mockResolvedValue(level);

  expect((await openHjem()).text()).toContain(`${shown}Ordle`);
});

// Given that the newest article at your level is in nynorsk
// When Hjem opens
// Then it shows one in bokmål instead: at your level if there is one, or else the newest. Nynorsk only comes if that's all there is
test.each([
  [[article('Nytt', 'A2', 'nynorsk'), article('Vanskelig', 'B1', 'bokmål'), article('Lett', 'A2', 'bokmål')], 'LettA2'],
  [[article('Nytt', 'A2', 'nynorsk'), article('Vanskelig', 'B1', 'bokmål')], 'VanskeligB1'],
  [[article('Nyast', 'B1', 'nynorsk'), article('Nytt', 'A2', 'nynorsk')], 'NyttA2'],
])('the news on Hjem is in bokmål (%#)', async (today, shown) => {
  mockApi.getNews.mockResolvedValue(today);

  expect((await openHjem()).text()).toContain(`Nyheter${shown}Ordle`);
});

// Given an article on Hjem, and a level that was chosen in Medier earlier
// When you tap the article
// Then Medier opens with that one as the big one, and isn't hidden by the level
test('tapping the news opens that article', async () => {
  const hjem = await openHjem();
  await act(async () => news.setLevel('B2'));

  await hjem.tap('Nyheter');

  expect(mockNavigate).toHaveBeenCalledWith('/media');
  expect([news.chosen, news.level]).toEqual([{ link: 'Lett' }, null]);
});

// Given no connection
// When Hjem opens
// Then you can still talk, write and play, and the row for news leads to Medier, which says more
test('without a connection, Hjem still works', async () => {
  for (const ask of Object.values(mockApi)) ask.mockRejectedValue(new Error('No connection') as never);
  const hjem = await openHjem();

  expect(hjem.text()).toContain('NyheterSiste nytt fra NRKOrdleDagens ord venter');
  expect(hjem.has('image', '0 dager på rad')).toBe(false);
  await hjem.tap('Nyheter');
  expect(mockNavigate).toHaveBeenCalledWith('/media');
  expect(news.chosen).toBeNull();
});

// Given Hjem
// When you tap the field, the round button and Ordle
// Then they open Skriv, Snakk and Ordle
test('the way to Skriv, Snakk and Ordle', async () => {
  const hjem = await openHjem();
  await hjem.tap('Snakk eller skriv på norsk');
  await hjem.tap('Snakk med RoD');
  await hjem.tap('Ordle');

  expect(mockNavigate.mock.calls).toEqual([['/chat'], ['/talk'], ['/ordle']]);
});

// Given today's Ordle
// When it's not started, in the middle or finished
// Then Hjem says so
test.each([
  [[], /Dagens ord venter$/], [['SKOLE'], /Dagens ord venterEtt forsøk brukt$/], [['KVELD'], /Nytt ord i morgen$/],
])('Ordle on Hjem after %j', async (guesses, shown) => {
  mockGame = { ...mockGame, guesses };

  expect((await openHjem()).text()).toMatch(shown);
});

// Given a number of days in a row
// When Hjem opens
// Then as many dots are lit, but never more than seven. A screen reader gets the real number
test.each([[0, 0], [1, 1], [5, 5], [7, 7], [30, 7]])('%s days in a row lights %s dots', async (days, lit) => {
  mockApi.getStreak.mockResolvedValue(days);
  const hjem = await openHjem();

  expect(hjem.has('image', days === 1 ? 'Én dag på rad' : `${days} dager på rad`)).toBe(true);
  const glowing = root.container.queryAll((e) => JSON.stringify(e.props.style ?? '').includes('radial-gradient'));
  expect(glowing).toHaveLength(lit);
});

// Given Hjem was opened before midnight
// When you come back to it the next day
// Then it shows the new date
test('the date is always today', async () => {
  const hjem = await openHjem();
  expect(hjem.text()).toContain('Tirsdag 29. desember');

  jest.setSystemTime(new Date(2026, 11, 30, 0, 10));
  await act(async () => { mockOpen.forEach((open) => { open(); }); });

  expect(hjem.text()).toContain('Onsdag 30. desember');
});
