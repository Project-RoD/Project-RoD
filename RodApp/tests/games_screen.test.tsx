import { afterEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot, TestInstance } from 'test-renderer';
import GamesScreen from '../app/(tabs)/games';
import type { Game } from '../utils/ordle';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ router: { navigate: (to: string) => mockNavigate(to) } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' } }));
jest.mock('../components/Sky', () => ({ Sky: () => null, Floating: 'View' }));
let mockGame: Game | null;
jest.mock('../utils/use_ordle', () => ({ useOrdle: () => ({ game: mockGame }) }));

let root: ReturnType<typeof createRoot>;
afterEach(() => act(async () => { root.unmount(); }));

const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
async function openSpill(guesses: string[]) {
  mockGame = { day: '2026-12-31', word: 'KVELD', guesses, isCounted: false };
  root = createRoot();
  await act(async () => { root.render(<GamesScreen />); });
  return root.container;
}

// Given today's Ordle, not started, in the middle, solved or lost
// When Spill opens
// Then it says how it's going, and what the button does
test.each([
  ['not started', [], 'Gjett dagens ord på seks forsøk.Dagens ord venter.Start'],
  ['one guess', ['SKOLE'], 'Gjett dagens ord på seks forsøk.Ett forsøk brukt i dagFortsett'],
  ['two guesses', ['SKOLE', 'KJOLE'], 'Gjett dagens ord på seks forsøk.To forsøk brukt i dagFortsett'],
  ['solved right away', ['KVELD'], 'Du klarte det på ett forsøk.Nytt ord i morgen.Se brettet'],
  ['lost', Array(6).fill('SKOLE'), 'Ordet var «kveld».Nytt ord i morgen.Se brettet'],
])('Spill shows how today went: %s', async (_when, guesses: string[], text) => {
  expect(words(await openSpill(guesses))).toBe(`SpillOrdle${text}`);
});

// Given Spill
// When you tap the button
// Then Ordle opens
test('the button opens Ordle', async () => {
  const [button] = (await openSpill([])).queryAll((e) => e.props.accessibilityRole === 'button');
  await act(async () => { button.props.onClick({ stopPropagation() {} }); });

  expect(mockNavigate).toHaveBeenCalledWith('/ordle');
});
