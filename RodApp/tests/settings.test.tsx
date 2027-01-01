import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import LevelScreen from '../app/level';
import SettingsScreen from '../app/settings';
import WelcomeScreen from '../app/welcome';
import { SkyMovesProvider, useCalm } from '../utils/use_calm';
import { StartContext } from '../utils/use_start';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { navigate: (to: string) => mockNavigate(to) },
    useFocusEffect: (onOpen: () => void) => useEffect(onOpen, [onOpen]),
  };
});
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.10.0' } } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: 'View' }, useReducedMotion: () => false,
}));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
jest.mock('../utils/use_voice', () => ({ VOICE_KEY: 'rod_read_aloud_v1' }));

let mockSaved: Record<string, string> = {};
jest.mock('../utils/storage', () => ({
  readItem: async (key: string) => mockSaved[key] ?? null,
  saveItem: async (key: string, value: string) => { mockSaved[key] = value; },
}));

const mockGetLevel = jest.fn<() => Promise<string>>();
const mockSaveLevel = jest.fn<(level: string) => Promise<void>>();
jest.mock('../utils/talk_api', () => ({
  getLevel: () => mockGetLevel(), saveLevel: (level: string) => mockSaveLevel(level),
}));

let calm: boolean;
const setCalm = (now: boolean) => { calm = now; };
function IsItCalm() {
  setCalm(useCalm());
  return null;
}
const mockLevelIsChosen = jest.fn(async () => {});
const start = { tryAgain: () => {}, levelIsChosen: mockLevelIsChosen };
const screens = { settings: SettingsScreen, level: LevelScreen, welcome: WelcomeScreen };

let root: ReturnType<typeof createRoot>;
async function open(name: keyof typeof screens) {
  const Screen = screens[name];
  root = createRoot();
  await act(async () => {
    root.render(<StartContext value={start}><SkyMovesProvider><Screen /><IsItCalm /></SkyMovesProvider></StartContext>);
  });
}
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
const text = () => words(root.container);
const find = (role: string, name: string) => root.container.queryAll((e) => (
  e.props.accessibilityRole === role && (e.props.accessibilityLabel ?? words(e)).startsWith(name)
))[0];
const press = (role: string, name: string) => { find(role, name).props.onClick({ stopPropagation() {} }); };
const tap = (role: string, name: string) => act(async () => { press(role, name); });
const isOn = (role: string, name: string) => find(role, name).props.accessibilityState.checked;

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.clearAllMocks();
  mockSaved = {};
  mockGetLevel.mockReset().mockResolvedValue('A2');
  mockSaveLevel.mockReset().mockResolvedValue(undefined);
});
afterEach(() => act(async () => { root.unmount(); }));

// Given someone at A2
// When they open Innstillinger
// Then it shows their level, the way to change it, and the version of the app
test('Innstillinger shows the level and the version', async () => {
  await open('settings');

  expect(text()).toContain('NivåA2');
  expect(text()).toContain('RoD 0.10');
  await tap('button', 'Nivå');
  expect(mockNavigate).toHaveBeenCalledWith('/level');
});

// Given nobody has touched the switches
// When you turn off "Himmelen følger telefonen"
// Then nothing drifts or slides any more, also the next time you open the app
test('turning off the moving sky', async () => {
  await open('settings');
  expect([isOn('switch', 'Himmelen følger telefonen'), calm]).toEqual([true, false]);

  await tap('switch', 'Himmelen følger telefonen');
  expect([isOn('switch', 'Himmelen følger telefonen'), calm]).toEqual([false, true]);

  await act(async () => { root.unmount(); });
  await open('settings');
  expect([isOn('switch', 'Himmelen følger telefonen'), calm]).toEqual([false, true]);
});

// Given answers that aren't read aloud
// When you turn it on in Innstillinger
// Then it's the same choice as the button in Skriv
test('reading aloud is the same choice as in Skriv', async () => {
  await open('settings');
  expect(isOn('switch', 'Les svarene høyt')).toBe(false);

  await tap('switch', 'Les svarene høyt');

  expect(isOn('switch', 'Les svarene høyt')).toBe(true);
  expect(mockSaved).toEqual({ rod_read_aloud_v1: 'on' });
});

// Given someone at A2
// When they tap B1
// Then it's chosen at once, before the backend has answered
test('a new level is chosen at once', async () => {
  let finish = () => {};
  mockSaveLevel.mockReturnValueOnce(new Promise((done) => { finish = done; }));
  await open('level');
  expect(isOn('radio', 'A2')).toBe(true);

  await tap('radio', 'B1');

  expect([isOn('radio', 'A2'), isOn('radio', 'B1')]).toEqual([false, true]);
  expect(mockSaveLevel).toHaveBeenCalledWith('B1');
  await act(async () => { finish(); });
});

// Given no connection
// When you tap B1
// Then the old level comes back, and the screen says why. Picking again works
test('a level that could not be saved', async () => {
  mockSaveLevel.mockRejectedValueOnce(new Error('No connection'));
  await open('level');

  await tap('radio', 'B1');
  expect(isOn('radio', 'A2')).toBe(true);
  expect(text()).toContain('Fikk ikke lagret nivået. Prøv igjen.');

  await tap('radio', 'B1');
  expect(isOn('radio', 'B1')).toBe(true);
  expect(text()).not.toContain('Fikk ikke lagret nivået');
});

// Given someone at A1, who sees the app in English
// When they change to A2
// Then the app is in Norwegian at once. Before that, the screen told them so
test('the app changes to Norwegian when you leave A1', async () => {
  mockGetLevel.mockResolvedValue('A1');
  await open('level');
  expect(text()).toContain('From A2, the whole app is in Norwegian.');

  await tap('radio', 'A2');

  expect(text()).toContain('Du kan bytte når som helst.');
  expect(text()).not.toContain('Norwegian');
});

// Given a slow connection
// When you tap A1 and then B1
// Then they are saved one at a time, so B1 is the one that stays
test('two quick choices are saved in order', async () => {
  let finishFirst = () => {};
  mockSaveLevel.mockReturnValueOnce(new Promise((done) => { finishFirst = done; }));
  await open('level');

  await tap('radio', 'A1');
  await tap('radio', 'B1');
  expect(mockSaveLevel.mock.calls).toEqual([['A1']]);

  await act(async () => { finishFirst(); });
  expect(mockSaveLevel.mock.calls).toEqual([['A1'], ['B1']]);
  expect(isOn('radio', 'B1')).toBe(true);
});

// Given a new user
// When they haven't picked a level
// Then nothing is chosen for them, and they can't go on
test('the first launch has no level chosen', async () => {
  await open('welcome');

  expect(['A1', 'A2', 'B1'].map((level) => isOn('radio', level))).toEqual([false, false, false]);
  expect(find('button', 'Choose a level').props.accessibilityState.disabled).toBe(true);
});

// Given a new user without a connection
// When they pick A2 and tap the button
// Then they stay and see why, in English. When it works, they come in
test('the first launch lets you in when the level is saved', async () => {
  mockSaveLevel.mockRejectedValueOnce(new Error('No connection'));
  await open('welcome');
  await tap('radio', 'A2');
  await tap('button', 'Start at A2');
  expect(text()).toContain('Couldn’t save your level. Try again.');
  expect(mockLevelIsChosen).not.toHaveBeenCalled();

  await tap('button', 'Start at A2');

  expect(mockSaveLevel.mock.calls).toEqual([['A2'], ['A2']]);
  expect(mockLevelIsChosen).toHaveBeenCalledTimes(1);
});
