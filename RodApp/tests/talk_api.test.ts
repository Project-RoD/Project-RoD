import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { getAnswer, getChats, getCorrections, getMessages, getVoice, getWords, renameChat } from '../utils/talk_api';

jest.mock('../constants/config', () => ({
  ENDPOINTS: {
    CHAT: '/chat', GET_CHAT: '/chat', TRANSCRIBE: '/transcribe', SYNTHESIZE: '/synthesize', FEEDBACK: '/feedback',
    HISTORY: '/history', CONVERSATIONS: '/conversations',
  },
}));
jest.mock('../utils/user_manager', () => ({ getOrCreateUserId: async () => ({ id: 'kari' }) }));
jest.mock('expo-file-system', () => ({ File: class {} }));

const mockFetch = jest.fn<typeof fetch>();
const reply = (status: number, body: object = {}) => mockFetch.mockResolvedValue(
  { ok: status < 400, status, json: async () => body } as Response,
);
const chat = { key: 'a', conversationId: null as number | null, article: null, lastUsed: 0 };

beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});
afterEach(() => { jest.useRealTimers(); });

// Given a user in Snakk, and later in Skriv
// When they send something
// Then the backend is told if they are talking, because RoD keeps it short then
test('RoD knows if you are talking or writing', async () => {
  reply(200, { content: 'Hei!', translation: 'Hi!', conversation_id: 7, user_message_id: 3 });

  expect(await getAnswer(chat, 'Hei', true)).toEqual({
    text: 'Hei!', translation: 'Hi!', conversationId: 7, messageId: 3,
  });
  expect(JSON.parse(mockFetch.mock.calls[0][1]!.body as string)).toMatchObject({
    user_id: 'kari', message: 'Hei', talking: true, force_new: true,
  });

  await getAnswer({ ...chat, conversationId: 7 }, 'Hei', false);
  expect(JSON.parse(mockFetch.mock.calls[1][1]!.body as string)).toMatchObject({
    conversation_id: 7, force_new: false, talking: false,
  });
});

// Given a recording without words, or a chat that no longer exists
// When the backend says so
// Then it isn't treated as a broken connection
test('nothing to hear and no such chat are not failures', async () => {
  reply(422);
  expect(await getWords('recording.m4a')).toBeNull();
  reply(404);
  expect(await getMessages(7)).toBeNull();
});

// Given the backend is down
// When Snakk asks for something
// Then it fails, and an error never looks like something RoD or the user said
test.each([
  ['the words', () => getWords('recording.m4a')], ['the answer', () => getAnswer(chat, 'Hei', true)],
  ['the voice', () => getVoice('Hei')], ['the messages', () => getMessages(7)],
  ['the corrections', () => getCorrections(7)], ['the chats', () => getChats()], ['a new name', () => renameChat(7, 'Brunost')],
])('asking for %s fails when the backend is down', async (_what, ask) => {
  reply(502, { detail: 'Not working right now' });

  await expect(ask()).rejects.toThrow('502');
});

// Given a backend that never answers
// When 40 seconds have passed
// Then Snakk gives up, because the buttons are hidden while RoD thinks
test('RoD never thinks forever', async () => {
  jest.useFakeTimers();
  mockFetch.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    options!.signal!.addEventListener('abort', () => reject(new Error('Gave up')));
  }));
  const failed = expect(getAnswer(chat, 'Hei', true)).rejects.toThrow('Gave up');

  await jest.advanceTimersByTimeAsync(41_000);

  await failed;
});

// Given a chat with a correction
// When the app asks for the corrections
// Then it knows which message it belongs to
test('a correction comes with the number of its message', async () => {
  reply(200, { feedback: [{
    message_id: 3, user_text: 'Jeg skal butikken', correction: 'Jeg skal til butikken', explanation: 'You go to a place.',
  }] });

  expect(await getCorrections(7)).toEqual([
    { messageId: 3, said: 'Jeg skal butikken', right: 'Jeg skal til butikken', reason: 'You go to a place.' },
  ]);
  expect(mockFetch.mock.calls[0][0]).toBe('/feedback/7?user_id=kari');

  await getCorrections(null);
  expect(mockFetch.mock.calls[1][0]).toBe('/feedback?user_id=kari'); // From all chats
});

// Given a chat the user wants to call something else
// When the new name is saved
// Then the backend is told which chat, whose it is and the name
test('a new name is saved on the right chat', async () => {
  reply(200, { status: 'success' });

  await renameChat(7, 'Brunost og vafler');

  const [url, options] = mockFetch.mock.calls[0];
  expect([url, options!.method]).toEqual(['/conversations/7', 'PATCH']);
  expect(JSON.parse(options!.body as string)).toEqual({ user_id: 'kari', title: 'Brunost og vafler' });
});

// Given a saved chat
// When the app gets the list
// Then it knows the last message, and when it was as a time on this phone
test('the list of chats has the last message and the time', async () => {
  reply(200, { conversations: [{ id: 7, title: 'Brunost', last_message: 'Hei!', date: '2026-12-31T18:40:05.123456' }] });

  expect(await getChats()).toEqual([
    { id: 7, title: 'Brunost', lastMessage: 'Hei!', lastUsed: new Date(2026, 11, 31, 18, 40, 5, 123) },
  ]);
});
