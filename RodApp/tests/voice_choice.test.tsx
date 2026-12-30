import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { AppState } from 'react-native';
import { createRoot } from 'test-renderer';
import type { Voice } from '../utils/talk_api';
import { useVoice } from '../utils/use_voice';

const mockPhone = { saved: null as string | null, reading: [] as string[] };
jest.mock('../utils/storage', () => ({
  readItem: async () => mockPhone.saved,
  saveItem: async (_key: string, value: string) => { mockPhone.saved = value; },
}));
jest.mock('expo-audio', () => ({ setAudioModeAsync: async () => {} }));
let mockIsOnTop = true; // Skriv is the screen you see
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (onFocus: () => () => void) => {
    const isOnTop = mockIsOnTop;
    useEffect(() => (isOnTop ? onFocus() : undefined), [isOnTop, onFocus]);
  } };
});
jest.mock('../utils/read_aloud', () => ({
  readAloud: ({ text }: { text: string }) => {
    mockPhone.reading.push(text);
    return { stop: () => { mockPhone.reading = mockPhone.reading.filter((one) => one !== text); } };
  },
}));
const mockGetVoice = jest.fn<(text: string) => Promise<Voice>>();
jest.mock('../utils/talk_api', () => ({ getVoice: (text: string) => mockGetVoice(text) }));

let voice: ReturnType<typeof useVoice>;
let root: ReturnType<typeof createRoot>;
const look = (now: typeof voice) => { voice = now; };
function Skriv() {
  look(useVoice());
  return null;
}
const open = async () => {
  root = createRoot();
  await act(async () => { root.render(<Skriv />); });
};
const close = () => act(async () => { root.unmount(); });
const showSkriv = (isOnTop: boolean) => act(async () => {
  mockIsOnTop = isOnTop;
  root.render(<Skriv />);
});
const toggle = () => act(async () => { voice.toggle(); });
const read = (text: string) => act(async () => { voice.read(text); });

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(mockPhone, { saved: null, reading: [] });
  mockIsOnTop = true;
  AppState.currentState = 'active';
  mockGetVoice.mockReset().mockResolvedValue({ url: 'voice.mp3', words: [] });
});
afterEach(close);

// Given someone who has never touched the voice button
// When RoD answers in Skriv
// Then nothing is read aloud, and we don't pay for a voice
test('the voice is off from the start', async () => {
  await open();
  await read('Hei!');

  expect(voice.isOn).toBe(false);
  expect(mockGetVoice).not.toHaveBeenCalled();
});

// Given the user has turned the voice on
// When they come back later
// Then it is still on, and RoD's answers are read aloud
test('the app remembers the choice', async () => {
  await open();
  await toggle();
  await close();
  await open();
  expect(voice.isOn).toBe(true);
  await read('Hei!');
  expect(mockPhone.reading).toEqual(['Hei!']);

  await toggle();
  await close();
  await open();
  expect(voice.isOn).toBe(false);
});

// Given RoD is speaking, or the sound is on its way
// When the user turns the voice off, or leaves the screen
// Then RoD is quiet at once, also if the voice is turned on again
test.each(['turns it off', 'leaves'])('RoD stops when the user %s', async (what) => {
  const stop = what === 'leaves' ? close : toggle;
  mockPhone.saved = 'on';
  await open();
  await read('Hei!');
  await stop();
  expect(mockPhone.reading).toEqual([]);

  mockPhone.saved = 'on';
  await open();
  let arrive!: (voice: Voice) => void;
  mockGetVoice.mockReturnValueOnce(new Promise((resolve) => { arrive = resolve; }));
  await read('Hei igjen!');
  await stop();
  if (what !== 'leaves') await toggle();
  await act(async () => arrive({ url: 'voice.mp3', words: [] }));
  expect(mockPhone.reading).toEqual([]);
});

// Given the voice is on
// When the user opens the list of chats, and RoD answers while it is on top
// Then RoD stops, and we don't pay to read something the user can't see. Back in Skriv, the voice works again
test('RoD is quiet while another screen is on top', async () => {
  mockPhone.saved = 'on';
  await open();
  await read('En');
  await showSkriv(false);
  expect(mockPhone.reading).toEqual([]);

  await read('To');
  expect(mockGetVoice).toHaveBeenCalledTimes(1);

  await showSkriv(true);
  expect(mockPhone.reading).toEqual([]);
  await read('Tre');
  expect(mockPhone.reading).toEqual(['Tre']);
});

// Given the voice is on
// When RoD answers while the user is in another app
// Then nothing is read aloud, and we don't pay for it
test('RoD is quiet while the app is in the background', async () => {
  mockPhone.saved = 'on';
  await open();
  AppState.currentState = 'background';
  await read('Hei!');

  expect(mockGetVoice).not.toHaveBeenCalled();
});

// Given RoD is speaking
// When a newer answer comes
// Then only the newest is heard
test('two answers are never read at the same time', async () => {
  mockPhone.saved = 'on';
  await open();
  await read('En');
  await read('To');

  expect(mockPhone.reading).toEqual(['To']);
});

// Given the voice is on, but fails
// When RoD answers
// Then nothing breaks, and the next answer is read aloud
test('a voice that fails', async () => {
  mockPhone.saved = 'on';
  mockGetVoice.mockRejectedValueOnce(new Error('502'));
  await open();
  await read('En');
  expect(mockPhone.reading).toEqual([]);

  await read('To');
  expect(mockPhone.reading).toEqual(['To']);
});
