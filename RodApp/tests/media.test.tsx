import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import MediaScreen from '../app/(tabs)/media';

jest.mock('../constants/config', () => ({ ENDPOINTS: { MEDIA_NEWS: 'http://localhost/media/news' } }));
jest.mock('../utils/current_chat', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'View' }));

// Medier stays in the background when you go to another screen, so opening it again only gives it focus
let mockOpen: () => void;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({}),
    useFocusEffect: (onOpen: () => void) => {
      mockOpen = onOpen;
      useEffect(() => { onOpen(); }, [onOpen]);
    },
  };
});

type News = { title: string; level: string | null }[];
const answer = (news: News, ok = true) => ({
  ok, json: async () => ({ articles: news.map((article) => ({ ...article, link: article.title })) }),
}) as Response;
const mockFetch = jest.fn<() => Promise<Response>>();

const MINUTE = 60 * 1000;
let now = 0;
beforeEach(() => {
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

let root: ReturnType<typeof createRoot>;
afterEach(() => act(async () => { root.unmount(); }));

async function openMedier(news: News) {
  mockFetch.mockResolvedValueOnce(answer(news));
  root = createRoot();
  await act(async () => { root.render(<MediaScreen />); });
  return { shows: (title: string) => root.container.queryAll((e) => e.children.includes(title)).length > 0 };
}
const openAgainAfter = (time: number) => act(async () => { now += time; mockOpen(); });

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
