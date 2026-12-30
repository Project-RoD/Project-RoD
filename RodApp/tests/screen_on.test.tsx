import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import { useScreenOn } from '../utils/use_screen_on';

const mockKeptOnBy = new Set<string>();
const mockPhone = { refuses: false };
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (name: string) => {
    if (mockPhone.refuses) throw new Error('Unable to activate keep awake');
    mockKeptOnBy.add(name);
  },
  deactivateKeepAwake: async (name: string) => { mockKeptOnBy.delete(name); },
}));

const MINUTE = 60 * 1000;
const isKeptOn = () => mockKeptOnBy.size > 0;
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

let touch: () => void;
const look = (keepOn: () => void) => { touch = keepOn; };
function Snakk({ phase }: { phase: string }) {
  look(useScreenOn(phase));
  return null;
}
let root: ReturnType<typeof createRoot>;
const show = (phase: string) => act(async () => { root.render(<Snakk phase={phase} />); });

beforeEach(() => {
  jest.useFakeTimers();
  mockKeptOnBy.clear();
  mockPhone.refuses = false;
  root = createRoot();
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

// Given Snakk is open
// When nothing happens
// Then the screen stays on for 3 minutes, and then the phone goes dark as normal
test('a forgotten phone goes dark', async () => {
  await show('ready');
  await wait(2.9 * MINUTE);
  expect(isKeptOn()).toBe(true);

  await wait(0.2 * MINUTE);
  expect(isKeptOn()).toBe(false);
});

// Given Snakk has been open for a while
// When the user touches the screen, or RoD starts to talk
// Then the 3 minutes start again
test.each(['touch', 'RoD talks'])('the time starts again (%s)', async (what) => {
  await show('ready');
  await wait(2 * MINUTE);
  if (what === 'touch') touch();
  else await show('rodSpeaks');

  await wait(2 * MINUTE);
  expect(isKeptOn()).toBe(true);
  await wait(1.1 * MINUTE);
  expect(isKeptOn()).toBe(false);
});

// Given the phone went dark
// When the user comes back and touches the screen
// Then it stays on again
test('it stays on again when you come back', async () => {
  await show('ready');
  await wait(4 * MINUTE);
  touch();

  await wait(2 * MINUTE);
  expect(isKeptOn()).toBe(true);
});

// Given Snakk keeps the screen on
// When the user leaves
// Then the other screens go dark as normal
test('leaving Snakk turns it off', async () => {
  await show('ready');
  expect(isKeptOn()).toBe(true);
  await act(async () => { root.unmount(); });

  expect(isKeptOn()).toBe(false);
  await wait(4 * MINUTE); // And no timer is left
  expect(isKeptOn()).toBe(false);
});

// Given a phone that refuses to keep the screen on
// When Snakk opens
// Then it still works, and the next touch tries again
test('a phone that refuses does not break Snakk', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockPhone.refuses = true;
  await show('ready');
  expect(isKeptOn()).toBe(false);

  mockPhone.refuses = false;
  await act(async () => { touch(); });
  expect(isKeptOn()).toBe(true);
});
