import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { Voice } from '../utils/talk_api';
import { useVoice } from '../utils/use_voice';

const mockPhone = { saved: null as string | null, reading: [] as string[] };
jest.mock('../utils/storage', () => ({
  readItem: async () => mockPhone.saved,
  saveItem: async (_key: string, value: string) => { mockPhone.saved = value; },
}));
jest.mock('expo-audio', () => ({ setAudioModeAsync: async () => {} }));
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
const toggle = () => act(async () => { voice.toggle(); });
const read = (text: string) => act(async () => { voice.read(text); });

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(mockPhone, { saved: null, reading: [] });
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
