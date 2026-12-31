import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, ReactNode, useState as mockUseState } from 'react';
import { createRoot } from 'test-renderer';
import RootLayout from '../app/_layout';
import { useStart as mockUseStart } from '../utils/use_start';

const mockUser = { isNew: true, cannotLoad: false };
const mockLevelIsChosen = jest.fn(async () => {});
jest.mock('../utils/user_manager', () => ({
  getOrCreateUserId: async () => {
    if (mockUser.cannotLoad) throw new Error('Cannot read');
    return { id: 'someone', isNew: mockUser.isNew };
  },
  levelIsChosen: () => mockLevelIsChosen(),
}));
jest.mock('../constants/config', () => ({ API_BASE_URL: 'http://localhost' }));
jest.mock('../components/Sky', () => ({ SkyMotionProvider: ({ children }: { children: unknown }) => children }));
jest.mock('../utils/use_calm', () => ({ SkyMovesProvider: ({ children }: { children: unknown }) => children }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

// The font: still loading, loaded or failed
let mockSetFont: (font: [boolean, Error | null]) => void;
jest.mock('expo-font', () => ({
  useFonts: () => {
    const [font, setFont] = mockUseState<[boolean, Error | null]>([false, null]);
    mockSetFont = setFont;
    return font;
  },
}));

// Which screens can be opened right now
let mockScreens: string[] = [];
let mockStart: ReturnType<typeof mockUseStart>;
jest.mock('expo-router', () => {
  function Stack({ children }: { children: ReactNode }) {
    mockScreens = [];
    mockStart = mockUseStart();
    return children;
  }
  Stack.Screen = function Screen({ name }: { name: string }) {
    mockScreens.push(name);
    return null;
  };
  Stack.Protected = function Protected({ guard, children }: { guard: boolean; children: ReactNode }) {
    return guard ? children : null;
  };
  return { Stack };
});

let root: ReturnType<typeof createRoot>;
const startApp = () => act(async () => {
  root = createRoot();
  root.render(<RootLayout />);
});
const setFont = (...font: [boolean, Error | null]) => act(async () => mockSetFont(font));

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(mockUser, { isNew: true, cannotLoad: false });
  mockLevelIsChosen.mockReset().mockResolvedValue(undefined);
  mockScreens = [];
});
afterEach(() => act(async () => { root.unmount(); }));

// Given a new user, and a font that is slow or can't be loaded
// When the font is ready, or has failed
// Then the app asks for their level, and there is no way around it
test.each([[true, null], [false, new Error('No font')]])('a new user picks a level first', async (loaded, error) => {
  await startApp();
  expect(mockScreens).toEqual([]);

  await setFont(loaded, error);

  expect(mockScreens).toEqual(['welcome']);
});

// Given a new user who picks a level
// When it's saved
// Then the app opens, and the first screen is gone for good
test('picking a level opens the app', async () => {
  await startApp();
  await setFont(true, null);

  await act(() => mockStart.levelIsChosen());

  expect(mockLevelIsChosen).toHaveBeenCalledTimes(1);
  expect(mockScreens).toContain('(tabs)');
  expect(mockScreens).not.toContain('welcome');
});

// Given someone who has used the app before
// When the app starts
// Then it opens without asking for their level again
test('a returning user is not asked for a level', async () => {
  mockUser.isNew = false;
  await startApp();
  await setFont(true, null);

  expect(mockScreens).toContain('(tabs)');
  expect(mockScreens).not.toContain('welcome');
});

// Given a phone that can't read the ID right now
// When the app starts, and the user taps "Prøv igjen" once it works
// Then they first see only the message, and then the app
test('trying again after RoD could not start', async () => {
  Object.assign(mockUser, { isNew: false, cannotLoad: true });
  await startApp();
  await setFont(true, null);
  expect(mockScreens).toEqual(['start_failed']);

  mockUser.cannotLoad = false;
  await act(async () => mockStart.tryAgain());

  expect(mockScreens).toContain('(tabs)');
  expect(mockScreens).not.toContain('start_failed');
});
