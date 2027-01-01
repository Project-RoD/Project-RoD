import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import MediaScreen from '../app/(tabs)/media';
import { allTexts } from '../constants/texts';
import { publishedText } from '../utils/dates';
import { NewsProvider } from '../utils/use_news';

jest.mock('../constants/config', () => ({ ENDPOINTS: { MEDIA_NEWS: 'http://localhost/media/news' } }));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
const mockStartNewChat = jest.fn(async (_article: object) => {});
jest.mock('../utils/current_chat', () => ({ startNewChat: (article: object) => mockStartNewChat(article) }));

// Medier stays in the background when you go to another screen, so opening it again only gives it focus
let mockOpen: () => void;
const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { navigate: (to: string) => mockNavigate(to) },
    useFocusEffect: (onOpen: () => void) => {
      mockOpen = onOpen;
      useEffect(() => { onOpen(); }, [onOpen]);
    },
  };
});

type News = { title: string; level: string | null; language?: string; published_at?: string; image_url?: string; small_image_url?: string }[];
const answer = (news: News, ok = true) => ({
  ok,
  json: async () => ({
    articles: news.map((article) => ({ summary: 'Kort fortalt.', ...article, link: `https://nrk.no/${article.title}` })),
  }),
}) as Response;
const mockFetch = jest.fn<() => Promise<Response>>();

const MINUTE = 60 * 1000;
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 31, 20, 0) });
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

let root: ReturnType<typeof createRoot>;
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
async function openMedier(news?: News) {
  if (news) mockFetch.mockResolvedValueOnce(answer(news));
  root = createRoot();
  await act(async () => { root.render(<NewsProvider><MediaScreen /></NewsProvider>); });
  return {
    text: () => words(root.container),
    shows: (title: string) => words(root.container).includes(title),
    tap: (name: string) => act(async () => {
      const button = root.container.queryAll((e) => /button|radio$/.test(e.props.accessibilityRole) && words(e).startsWith(name));
      button[0].props.onClick({ stopPropagation() {} });
    }),
  };
}
const pictures = () => root.container.queryAll((e) => e.type === 'Image');
const openAgainAfter = (time: number) => act(async () => {
  jest.setSystemTime(Date.now() + time);
  mockOpen();
});

const FOUR: News = [
  { title: 'Snø i Hamar', level: 'A2', published_at: new Date(2026, 11, 31, 9, 14).toISOString() },
  { title: 'Toget er fullt', level: 'A2', published_at: new Date(2026, 11, 31, 7, 40).toISOString() },
  { title: 'Åpent på søndag', level: 'B1', published_at: new Date(2026, 11, 30, 23, 59).toISOString() },
  { title: 'Isen smelter', level: 'B2', published_at: new Date(2026, 11, 28, 12, 0).toISOString() },
];

// Given articles from today, yesterday and before that
// When Medier opens
// Then the newest is the big one, and the others stand below with their level and date
test('the newest article is the big one, and all have a date', async () => {
  const medier = await openMedier(FOUR);

  expect(medier.text()).toContain('NyheterSnø i HamarA2 · i dag 09.14Diskuter med RoDLes hos NRK');
  expect(medier.text()).toContain('Toget er fulltA2 · i dag 07.40Åpent på søndagB1 · i gårIsen smelterB2 · 28. des.');
});

// Given an article without a date, and one without a level
// When Medier opens
// Then it only shows what it knows
test('a missing date or level is left out', async () => {
  const medier = await openMedier([
    { title: 'Uten nivå', level: null, published_at: FOUR[0].published_at }, { title: 'Uten dato', level: 'A2' },
  ]);

  expect(medier.text()).toContain('Uten nivåi dag 09.14Diskuter');
  expect(medier.text()).toMatch(/Uten datoA2$/);
});

const MIXED: News = [
  { ...FOUR[0], language: 'nynorsk' }, { ...FOUR[1], language: 'bokmål' }, { ...FOUR[2], language: 'nynorsk' }, { ...FOUR[3], language: 'bokmål' },
];

// Given that the newest article is in nynorsk
// When Medier opens
// Then the big one is in bokmål, and the nynorsk ones stay in the list and say so
test('the big article is in bokmål, and nynorsk is marked', async () => {
  const medier = await openMedier(MIXED);

  expect(medier.text()).toContain('NyheterToget er fulltA2 · i dag 07.40Diskuter');
  expect(medier.text()).toContain('Snø i HamarA2 · nynorsk · i dag 09.14Åpent på søndagB1 · nynorsk · i gårIsen smelterB2 · 28. des.');
});

// Given articles in bokmål and nynorsk
// When you tap one in nynorsk, or choose a level that only has nynorsk
// Then it becomes the big one, like any other article
test('nynorsk can still be read', async () => {
  const medier = await openMedier(MIXED);

  await medier.tap('Snø i Hamar');
  expect(medier.text()).toContain('NyheterSnø i HamarA2 · nynorsk · i dag 09.14Diskuter');

  await medier.tap('B1');
  expect(medier.text()).toContain('NyheterÅpent på søndagB1 · nynorsk · i gårDiskuter');

  await medier.tap('C1');
  expect(medier.text()).toContain('NyheterToget er fullt');
});

// Given that every article is in nynorsk
// When Medier opens
// Then the newest is the big one
test('only nynorsk today', async () => {
  const medier = await openMedier(FOUR.map((article) => ({ ...article, language: 'nynorsk' })));

  expect(medier.text()).toContain('NyheterSnø i HamarA2 · nynorsk · i dag 09.14Diskuter');
});

// Given articles with a big and a small picture, one with only a big one, and one without
// When Medier opens
// Then the first one shows the big picture, and the list the small ones. The article without gets no empty box
test('every article has its own picture', async () => {
  await openMedier([
    { title: 'Snø', level: 'A2', image_url: 'snow-1600.jpg', small_image_url: 'snow-640.jpg' },
    { title: 'Toget', level: 'A2', image_url: 'train-1600.jpg', small_image_url: 'train-640.jpg' },
    { title: 'Isen', level: 'B1', image_url: 'ice.jpg' },
    { title: 'Uten', level: 'B2' },
  ]);

  expect(pictures().map((picture) => picture.props.source)).toEqual(['snow-1600.jpg', 'train-640.jpg', 'ice.jpg']);
});

// Given a picture that can't be loaded
// When the news is fetched again later
// Then the article had no empty box in the meantime, and the picture gets a new try
test('a picture that fails goes away until next time', async () => {
  const news: News = [{ title: 'Snø', level: 'A2' }, { title: 'Toget', level: 'A2', image_url: 'train.jpg' }];
  const medier = await openMedier(news);

  await act(async () => { pictures()[0].props.onError(); });
  expect(pictures()).toEqual([]);
  expect(medier.shows('Toget')).toBe(true);

  mockFetch.mockResolvedValueOnce(answer(news));
  await openAgainAfter(2 * MINUTE);
  expect(pictures()).toHaveLength(1);
});

// Given an article from last New Year's Eve
// When it's New Year's Day
// Then it says yesterday, and the days before that have a date
test('the date of an article around New Year', () => {
  const { dates } = allTexts.norwegian;
  const when = (...date: [number, number, number]) => publishedText(new Date(...date), dates, new Date(2027, 0, 1, 8, 0));

  expect(when(2026, 11, 31)).toBe('i går');
  expect(when(2026, 11, 30)).toBe('30. des.');
});

// Given a list of articles
// When you tap one of them
// Then it becomes the big one, and both buttons are about that article
test('tapping an article makes it the big one', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  const medier = await openMedier(FOUR);

  await medier.tap('Isen smelter');
  expect(medier.text()).toContain('NyheterIsen smelterB2 · 28. des.');

  await medier.tap('Les hos NRK');
  expect(openURL).toHaveBeenCalledWith('https://nrk.no/Isen smelter');
  await medier.tap('Diskuter med RoD');
  expect(mockStartNewChat).toHaveBeenCalledWith({ title: 'Isen smelter', summary: 'Kort fortalt.' });
  expect(mockNavigate).toHaveBeenCalledWith('/chat');
});

// Given articles at A2, B1 and B2
// When you choose a level
// Then only those are left, and it says so when there are no more, or none at all
test('choosing a level', async () => {
  const medier = await openMedier(FOUR);

  await medier.tap('A2');
  expect(medier.shows('Toget er fullt')).toBe(true);
  expect(medier.shows('Isen smelter')).toBe(false);

  await medier.tap('B1');
  expect(medier.text()).toContain('NyheterÅpent på søndag');
  expect(medier.shows('Ikke mer på B1 akkurat nå.')).toBe(true);

  await medier.tap('C1');
  expect(medier.shows('Ingenting på C1 ennå. Her er noe annet.')).toBe(true);
  expect(medier.shows('Snø i Hamar')).toBe(true);
});

// Given there is no connection the first time
// When you try again
// Then the news comes
test('trying again when the news could not be loaded', async () => {
  mockFetch.mockRejectedValueOnce(new Error('No internet'));
  const medier = await openMedier();
  expect(medier.shows('Fikk ikke hentet nyhetene')).toBe(true);

  mockFetch.mockResolvedValueOnce(answer(FOUR));
  await medier.tap('Prøv igjen');

  expect(medier.shows('Snø i Hamar')).toBe(true);
});

// Given Medier has shown some news
// When you open it again later
// Then it gets the newest articles, and the old ones stay on the screen until they are here
test('new articles show up without restarting the app', async () => {
  const medier = await openMedier([{ title: 'Snø i Hamar', level: 'A2' }]);
  let sendNews = (_: Response) => {};
  mockFetch.mockReturnValueOnce(new Promise((resolve) => { sendNews = resolve; }));

  await openAgainAfter(2 * MINUTE);
  expect(medier.shows('Snø i Hamar')).toBe(true);

  await act(async () => sendNews(answer([{ title: 'Ny bro i Hamar', level: 'B1' }])));
  expect(medier.shows('Ny bro i Hamar')).toBe(true);
});

// Given an article that has no level yet
// When you open Medier again right away
// Then it asks again, so the article gets its level
test('an article without a level gets it the next time', async () => {
  const medier = await openMedier([{ title: 'Snø i Hamar', level: null }]);
  mockFetch.mockResolvedValueOnce(answer([{ title: 'Snø i Hamar', level: 'A1+' }]));

  await openAgainAfter(1000);

  expect(medier.shows('A1+')).toBe(true);
});

// Given the news was just fetched, and every article has a level
// When you go back and forth between screens
// Then it doesn't ask again, because every time can lead to paid ratings
test('going back and forth does not fetch every time', async () => {
  await openMedier([{ title: 'Snø i Hamar', level: 'A2' }]);

  await openAgainAfter(1000);
  await openAgainAfter(1000);

  expect(mockFetch).toHaveBeenCalledTimes(1);
});

// Given Medier has shown some news
// When fetching it again fails
// Then the old news stays, and it tries again the next time you open it
test.each([
  ['there is no internet', () => mockFetch.mockRejectedValueOnce(new Error('No internet'))],
  ['the backend fails', () => mockFetch.mockResolvedValueOnce(answer([], false))],
])('the news stays when %s', async (_problem, fail) => {
  const medier = await openMedier([{ title: 'Snø i Hamar', level: 'A2' }]);
  fail();
  await openAgainAfter(2 * MINUTE);
  expect(medier.shows('Snø i Hamar')).toBe(true);

  mockFetch.mockResolvedValueOnce(answer([{ title: 'Ny bro i Hamar', level: 'B1' }]));
  await openAgainAfter(1000);
  expect(medier.shows('Ny bro i Hamar')).toBe(true);
});
