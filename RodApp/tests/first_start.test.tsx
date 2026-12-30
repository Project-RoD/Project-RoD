import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { createRoot } from 'test-renderer';
import RootLayout from '../app/_layout';

const mockUser = { isNew: true };
jest.mock('../utils/user_manager', () => ({
  getOrCreateUserId: async () => ({ id: 'someone', isNew: mockUser.isNew }),
}));
jest.mock('../constants/config', () => ({ API_BASE_URL: 'http://localhost' }));
jest.mock('../components/Sky', () => ({ SkyMotionProvider: ({ children }: { children: unknown }) => children }));

// The font: still loading, loaded or failed
let mockSetFont: (font: [boolean, Error | null]) => void;
jest.mock('expo-font', () => ({
  useFonts: () => {
    const [font, setFont] = mockUseState<[boolean, Error | null]>([false, null]);
    mockSetFont = setFont;
    return font;
  },
}));

// Opening a screen only works while the app's screens (the Stack) are there
const mockApp = { isShown: false, opened: [] as string[] };
jest.mock('expo-router', () => {
  function Stack() {
    mockUseEffect(() => {
      mockApp.isShown = true;
      return () => { mockApp.isShown = false; };
    }, []);
    return null;
  }
  Stack.Screen = function Screen() { return null; };
  return {
    Stack,
    useRouter: () => ({}),
    router: { push: (screen: string) => { if (mockApp.isShown) mockApp.opened.push(screen); } },
  };
});

const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const startApp = () => act(async () => { createRoot().render(<RootLayout />); });

beforeEach(() => {
  jest.useFakeTimers();
  mockUser.isNew = true;
  Object.assign(mockApp, { isShown: false, opened: [] });
});
afterEach(() => { jest.useRealTimers(); });

// Given a new user, and a font that takes longer to load than usual
// When the font is ready
// Then the app opens and asks for their level
test('a slow font does not stop a new user from choosing a level', async () => {
  await startApp();
  await wait(2000);
  await act(async () => mockSetFont([true, null]));
  await wait(1000);

  expect(mockApp.opened).toEqual(['/level_select']);
});

// Given a new user, and a font that can't be loaded
// When the app starts
// Then it opens anyway, with the phone's own font, and asks for their level
test('a font that fails does not stop a new user from choosing a level', async () => {
  await startApp();
  await wait(2000);
  await act(async () => mockSetFont([false, new Error('No font')]));
  await wait(1000);

  expect(mockApp.opened).toEqual(['/level_select']);
});

// Given someone who has used the app before
// When the app starts
// Then it opens without asking for their level again
test('a returning user is not asked for a level', async () => {
  mockUser.isNew = false;
  await startApp();
  await act(async () => mockSetFont([true, null]));
  await wait(1000);

  expect(mockApp.isShown).toBe(true);
  expect(mockApp.opened).toEqual([]);
});
