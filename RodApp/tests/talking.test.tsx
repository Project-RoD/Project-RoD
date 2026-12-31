import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import { keptFor } from '../utils/sending';
import { useTalking } from '../utils/use_talking';
import type { Answer, SavedMessage, Voice } from '../utils/talk_api';

const mockPhone = { mic: 'granted' as 'granted' | 'denied' | 'undetermined', answer: 'granted', loudness: -20, recording: false };
// stop: the sound stops to load more, at this second and for this many seconds
const mockSound = {
  startedAt: null as number | null, seconds: 2, hangs: false, stop: { at: 0, seconds: 0 }, played: [] as string[], isHeard: false,
  get stopsNow() {
    const passed = (Date.now() - this.startedAt!) / 1000;
    return passed >= this.stop.at && passed < this.stop.at + this.stop.seconds;
  },
  get currentTime() {
    if (this.hangs || this.startedAt === null) return 0;
    const passed = (Date.now() - this.startedAt) / 1000;
    return Math.min(this.seconds, passed - Math.min(this.stop.seconds, Math.max(0, passed - this.stop.at)));
  },
};
jest.mock('expo-audio', () => ({
  RecordingPresets: {},
  getRecordingPermissionsAsync: async () => ({ status: mockPhone.mic, granted: mockPhone.mic === 'granted' }),
  requestRecordingPermissionsAsync: async () => {
    mockPhone.mic = mockPhone.answer as 'granted';
    return { status: mockPhone.mic, granted: mockPhone.mic === 'granted' };
  },
  setAudioModeAsync: async () => {},
  useAudioRecorder: () => ({
    uri: 'recording.m4a',
    prepareToRecordAsync: async () => {},
    record: () => { mockPhone.recording = true; },
    stop: async () => { mockPhone.recording = false; },
    getStatus: () => ({ metering: mockPhone.loudness }),
  }),
  createAudioPlayer: ({ uri }: { uri: string }) => ({
    play: () => {
      mockSound.played.push(uri);
      mockSound.startedAt = Date.now();
      mockSound.isHeard = true;
    },
    // Tells when the sound is finished, as the real one does
    addListener: (_event: string, tell: (status: { didJustFinish: boolean }) => void) => {
      const check = setInterval(() => {
        const didJustFinish = mockSound.currentTime >= mockSound.seconds;
        if (didJustFinish) clearInterval(check);
        tell({ didJustFinish });
      }, 10);
    },
    get currentTime() { return mockSound.currentTime; },
    get playing() { return !mockSound.hangs && !mockSound.stopsNow && this.currentTime < mockSound.seconds; },
    pause: () => { mockSound.isHeard = false; },
    remove: () => {}, // On phones, the sound goes on after this
  }),
}));

let mockChat = { key: 'a', conversationId: null as number | null, article: null, lastUsed: 0 };
jest.mock('../utils/current_chat', () => ({
  getCurrentChat: async () => mockChat,
  startNewChat: async () => ({ ...mockChat, conversationId: null }),
  chatWasUsed: async () => null,
  isSameChat: (a: typeof mockChat, b: typeof mockChat) => a.key === b.key,
}));

const mockApi = {
  getMessages: jest.fn<(id: number) => Promise<SavedMessage[] | null>>(),
  getWords: jest.fn<(recording: string) => Promise<string | null>>(),
  getAnswer: jest.fn<(chat: unknown, text: string) => Promise<Answer>>(),
  getVoice: jest.fn<(text: string) => Promise<Voice>>(),
};
jest.mock('../utils/talk_api', () => ({
  getMessages: (id: number) => mockApi.getMessages(id),
  getWords: (recording: string) => mockApi.getWords(recording),
  getAnswer: (chat: unknown, text: string) => mockApi.getAnswer(chat, text),
  getVoice: (text: string) => mockApi.getVoice(text),
}));

let talk: ReturnType<typeof useTalking>;
let root: ReturnType<typeof createRoot>;
const look = (now: typeof talk) => { talk = now; };
function Snakk() {
  look(useTalking({ greeting: { text: 'Hei!', translation: 'Hi!' }, onLevel: () => {} }));
  return null;
}
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const open = async () => {
  root = createRoot();
  await act(async () => { root.render(<Snakk />); });
};
const tap = () => act(async () => { talk.press(); talk.release(); await jest.advanceTimersByTimeAsync(0); });
const texts = () => talk.messages.map((message) => message.text);

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(mockPhone, { mic: 'granted', answer: 'granted', loudness: -20, recording: false });
  Object.assign(mockSound, { startedAt: null, seconds: 2, hangs: false, stop: { at: 0, seconds: 0 }, played: [] });
  mockChat = { key: 'a', conversationId: null, article: null, lastUsed: 0 };
  Object.values(mockApi).forEach((ask) => ask.mockReset());
  mockApi.getWords.mockResolvedValue('Jeg var ute');
  mockApi.getAnswer.mockResolvedValue({
    text: 'Så fint! Hvor?', translation: 'How nice! Where?', conversationId: 7, messageId: 1,
  });
  mockApi.getVoice.mockResolvedValue({
    url: 'voice.mp3',
    words: [{ text: 'Så', start: 0, end: 0.3 }, { text: 'fint!', start: 0.4, end: 0.8 }, { text: 'Hvor?', start: 1.5, end: 1.9 }],
  });
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

// Given a new chat
// When Snakk opens
// Then RoD says hello, without asking the AI
test('a new chat starts with a greeting that costs nothing', async () => {
  await open();

  expect(talk.phase).toBe('ready');
  expect(texts()).toEqual(['Hei!']);
  expect(mockApi.getAnswer).not.toHaveBeenCalled();
});

// Given a conversation
// When the user taps, speaks and taps again
// Then their words are shown, RoD answers out loud, and it's their turn again
test('one whole round', async () => {
  await open();
  await act(async () => { talk.press(); });
  await wait(200);
  await act(async () => { talk.release(); });
  await wait(2000);
  expect(talk.phase).toBe('listening'); // Letting go after a quick tap doesn't send

  await act(async () => { talk.finish(); });
  expect(mockPhone.recording).toBe(false);
  expect(texts()).toEqual(['Hei!', 'Jeg var ute']);

  await wait(10_000);
  expect(talk.phase).toBe('ready');
  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint! Hvor?']);
  expect(talk.messages[2].translation).toBe('How nice! Where?');
  expect(mockSound.played).toEqual(['voice.mp3']);
});

// Given someone who holds the button while they speak
// When they let go
// Then it is sent
test('hold and let go also works', async () => {
  await open();
  await act(async () => { talk.press(); });
  await wait(1000);
  await act(async () => { talk.release(); });

  expect(mockApi.getWords).toHaveBeenCalledWith('recording.m4a');
});

// Given RoD answers with a pause between two words
// When the voice is playing
// Then each word shows up when it is said
test('words light up as they are spoken', async () => {
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  while (talk.phase !== 'rodSpeaks') await wait(10);

  await wait(100);
  expect(talk.wordsShown).toBe(1);
  await wait(500);
  expect(talk.wordsShown).toBe(2);
  await wait(700);
  expect(talk.wordsShown).toBe(2); // The pause
  await wait(400);
  expect(talk.wordsShown).toBe(3);
});

// Given a slow connection
// When the sound stops for a moment in the middle, to load the rest
// Then the words wait for it, and RoD isn't cut off
test('RoD is not cut off when the sound stops to load', async () => {
  mockSound.stop = { at: 0.6, seconds: 0.3 };
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  while (talk.phase !== 'rodSpeaks') await wait(10);

  await wait(1600); // The last word comes 1.5 seconds into the sound, which is now after 1.8
  expect(talk.wordsShown).toBe(2);
  await wait(300);
  expect(talk.wordsShown).toBe(3);
  await wait(300); // After 2.2 of 2.3 seconds
  expect(talk.phase).toBe('rodSpeaks');
  await wait(1200);
  expect(talk.phase).toBe('ready');
});

// Given RoD is speaking
// When the user leaves with the phone's own back button
// Then RoD is quiet at once
test('RoD stops when you leave while he speaks', async () => {
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  while (talk.phase !== 'rodSpeaks') await wait(10);
  await wait(300);
  expect(mockSound.isHeard).toBe(true);

  await act(async () => { root.unmount(); });
  expect(mockSound.isHeard).toBe(false);
});

// Given the voice fails, or the sound never starts
// When RoD answers
// Then the words are still shown, and the user can go on
test.each(['fails', 'hangs'])('RoD still answers when the voice %s', async (problem) => {
  if (problem === 'fails') mockApi.getVoice.mockRejectedValue(new Error('502'));
  mockSound.hangs = problem === 'hangs';
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  await wait(15_000);

  expect(talk.phase).toBe('ready');
  expect(talk.wordsShown).toBe(3);
});

// Given someone who changes their mind
// When they tap the X while speaking
// Then nothing is sent, and the microphone is off
test('cancelling sends nothing', async () => {
  await open();
  await tap();
  await act(async () => { talk.cancel(); });
  await wait(1000);

  expect(talk.phase).toBe('ready');
  expect(mockPhone.recording).toBe(false);
  expect(mockApi.getWords).not.toHaveBeenCalled();
});

// Given someone who says nothing at all
// When 20 seconds have passed
// Then the microphone turns off, and nothing is sent
test('silence is never sent', async () => {
  mockPhone.loudness = -60;
  await open();
  await tap();
  await wait(16_000);
  expect(talk.quiet).toBe(true);
  await wait(5000);

  expect(talk.phase).toBe('ready');
  expect(mockPhone.recording).toBe(false);
  expect(mockApi.getWords).not.toHaveBeenCalled();
});

// Given a recording without any words
// When it is sent
// Then RoD says so, and the conversation stays
test('RoD says so when it did not hear you', async () => {
  mockApi.getWords.mockResolvedValue(null);
  await open();
  await tap();
  await act(async () => { talk.finish(); });

  expect([talk.phase, talk.problem]).toEqual(['ready', 'notHeard']);
  expect(texts()).toEqual(['Hei!']);
  expect(mockApi.getAnswer).not.toHaveBeenCalled();
});

// Given no connection when the message is sent
// When the user tries again
// Then the same message is sent, and it is only shown once
test('a message that was not sent can be sent again', async () => {
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  await wait(5000);
  expect([talk.phase, talk.problem]).toEqual(['ready', 'notSent']);
  expect(talk.messages[1].notSent).toBe(true);

  await act(async () => { talk.tryAgain(); });
  await wait(10_000);

  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint! Hvor?']);
  expect(talk.messages[1].notSent).toBe(false);
  expect(talk.problem).toBeNull();
});

// Given a message that wasn't sent
// When the user says something new instead
// Then the old one goes away, because RoD never heard it. It isn't in Skriv anymore either
test('you can say something new instead of trying again', async () => {
  mockChat.key = 'something new';
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  await wait(5000);
  const inSkriv = () => keptFor(mockChat).notSent.map((message) => message.text);
  expect(inSkriv()).toEqual(['Jeg var ute']);

  mockApi.getWords.mockResolvedValue('Jeg var hjemme');
  await tap();
  await act(async () => { talk.finish(); });
  await wait(10_000);

  expect(texts()).toEqual(['Hei!', 'Jeg var hjemme', 'Så fint! Hvor?']);
  expect(inSkriv()).toEqual([]);
});

// Given no connection when the recording is sent
// When the user tries again
// Then they don't have to say it once more
test('a recording that was not sent can be sent again', async () => {
  mockApi.getWords.mockRejectedValueOnce(new Error('No connection'));
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  expect(talk.problem).toBe('notSent');

  await act(async () => { talk.tryAgain(); });
  await wait(10_000);

  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint! Hvor?']);
});

// Given RoD isn't allowed to use the microphone
// When Snakk opens, or when the user says no
// Then the screen explains it, and nothing is recorded
test.each(['denied', 'undetermined'] as const)('no microphone (%s)', async (status) => {
  Object.assign(mockPhone, { mic: status, answer: 'denied' });
  await open();
  if (status === 'undetermined') {
    expect(talk.phase).toBe('ready'); // Don't complain before we have asked
    await tap();
  }

  expect(talk.phase).toBe('noMic');
  expect(mockPhone.recording).toBe(false);
});

// Given a chat from before
// When Snakk opens
// Then the conversation goes on, and everything said is there
test('the conversation goes on where you left it', async () => {
  mockChat.conversationId = 7;
  mockApi.getMessages.mockResolvedValue([
    { id: 1, role: 'user', content: 'Hei' }, { id: 2, role: 'assistant', content: 'Hei, Kari!' },
  ]);
  await open();

  expect(talk.messages).toMatchObject([{ you: true, text: 'Hei' }, { you: false, text: 'Hei, Kari!' }]);
});

// Given a chat at A1, where every reply was saved with a translation
// When the user switches from Skriv to Snakk
// Then only RoD's newest message has its translation there
test('only the newest message is translated in Snakk', async () => {
  mockChat.conversationId = 7;
  mockApi.getMessages.mockResolvedValue([
    { id: 3, role: 'assistant', content: 'Hei!', translation: 'Hi!' },
    { id: 4, role: 'user', content: 'Hei', translation: null },
    { id: 5, role: 'assistant', content: 'Hva skjer?', translation: 'What is up?' },
  ]);
  await open();

  expect(talk.messages.map((message) => message.translation)).toEqual([null, null, 'What is up?']);
});

// Given a chat that can't be loaded
// When Snakk opens
// Then it says so, instead of looking like an empty chat
test('a chat that does not load can be tried again', async () => {
  mockChat.conversationId = 7;
  mockApi.getMessages.mockRejectedValueOnce(new Error('No connection'))
    .mockResolvedValueOnce([{ id: 6, role: 'user', content: 'Hei' }]);
  await open();
  expect(talk.phase).toBe('failed');

  await act(async () => { await talk.load(); });
  expect([talk.phase, ...texts()]).toEqual(['ready', 'Hei']);
});

// Given someone who leaves before RoD has answered
// When the answer comes
// Then we don't pay for a voice nobody hears
test('leaving stops the voice', async () => {
  let answer!: (reply: Answer) => void;
  mockApi.getAnswer.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  await open();
  await tap();
  await act(async () => { talk.finish(); });
  await act(async () => { root.unmount(); });
  answer({ text: 'Hei', translation: null, conversationId: 7, messageId: 1 });
  await wait(1000);

  expect(mockApi.getVoice).not.toHaveBeenCalled();
});

// Given an old chat, and a new message in it
// When RoD has answered
// Then your message has the number it's saved with, so a correction ends up in the right one
test('what you said knows the number it is saved with', async () => {
  mockChat.conversationId = 7;
  mockApi.getMessages.mockResolvedValue([{ id: 40, role: 'user', content: 'Hei' }]);
  mockApi.getAnswer.mockResolvedValue({ text: 'Så fint!', translation: null, conversationId: 7, messageId: 41 });
  await open();
  await tap();
  await tap();
  await wait(10_000);

  expect(talk.conversationId).toBe(7);
  expect(talk.messages.map((message) => message.id)).toEqual([40, 41, undefined]);
});
