import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

const mockPhone = { saved: null as string | null };
jest.mock('../utils/storage', () => ({
  readItem: async () => mockPhone.saved,
  saveItem: async (_key: string, value: string) => { mockPhone.saved = value; },
}));

let mockNextKey = 1;
jest.mock('expo-crypto', () => ({ randomUUID: () => `key-${mockNextKey++}` }));

// Loads the code from scratch, like closing the app and opening it again
function openApp(): typeof import('../utils/current_chat') {
  jest.resetModules();
  return require('../utils/current_chat');
}

const setTime = (time: string) => jest.useFakeTimers({ now: new Date(time) });

beforeEach(() => { mockPhone.saved = null; });
afterEach(() => { jest.useRealTimers(); });

// Given someone who has never chatted
// When they open Chat
// Then they get a new chat
test('the first chat is a new one', async () => {
  const chat = await openApp().getCurrentChat();

  expect(chat.conversationId).toBeNull();
});

// Given a chat used less than 5 hours ago, even if it was before midnight
// When the user closes the app and opens Chat again
// Then they are back in the same chat
test('you continue where you left off', async () => {
  setTime('2027-03-01T22:00:00');
  await openApp().openChat(12);

  setTime('2027-03-02T02:59:00');
  const chat = await openApp().getCurrentChat();

  expect(chat.conversationId).toBe(12);
});

// Given a chat that hasn't been used for 5 hours
// When the user opens Chat, with or without closing the app first
// Then they get a new chat
test.each([true, false])('after 5 hours you get a new chat (app closed: %s)', async (closed) => {
  setTime('2027-03-01T22:00:00');
  let app = openApp();
  await app.openChat(12);

  setTime('2027-03-02T03:00:00');
  if (closed) app = openApp();
  const chat = await app.getCurrentChat();

  expect(chat.conversationId).toBeNull();
});

// Given a chat that was opened 6 hours ago, with a reply 2 hours ago
// When the user opens Chat
// Then they are still in that chat, because each message starts the 5 hours over
test('each message starts the 5 hours over', async () => {
  setTime('2027-03-01T10:00:00');
  const app = openApp();
  const opened = await app.openChat(12);
  setTime('2027-03-01T14:00:00');
  await app.chatWasUsed(opened.key, 12);

  setTime('2027-03-01T16:00:00');
  const chat = await app.getCurrentChat();

  expect(chat.conversationId).toBe(12);
});

// Given a new chat
// When RoD has replied, and the user leaves Chat and comes back
// Then they are in the same chat, not in another new one
test('a new chat is not lost when you leave it', async () => {
  const app = openApp();
  const started = await app.startNewChat();
  await app.chatWasUsed(started.key, 34);

  const chat = await app.getCurrentChat();

  expect(chat.key).toBe(started.key);
  expect(chat.conversationId).toBe(34);
});

// Given a user who starts a new chat while RoD is still replying in the old one
// When the late reply arrives
// Then the new chat stays new
test('a late reply does not take over a new chat', async () => {
  const app = openApp();
  const old = await app.openChat(12);
  const started = await app.startNewChat();

  await app.chatWasUsed(old.key, 12);

  const chat = await app.getCurrentChat();
  expect(chat.key).toBe(started.key);
  expect(chat.conversationId).toBeNull();
});

// Given a user who is waiting for a reply
// When they pick the same chat in History before it arrives
// Then it is still the same chat, so the reply shows up
test('opening the chat you are already in keeps it open', async () => {
  const app = openApp();
  const waiting = await app.openChat(12);

  const reopened = await app.openChat(12);

  expect(reopened.key).toBe(waiting.key);
});

// Given a user who is waiting for a reply
// When they start a new chat and go back to the old one before it arrives
// Then the reply still belongs to the chat they are in
test.each([
  ['an older chat', 12],
  ['a chat that had no ID yet', null],
])('a late reply finds its chat again: %s', async (_name, id) => {
  setTime('2027-03-01T10:00:00');
  const app = openApp();
  const waiting = id ? await app.openChat(id) : await app.startNewChat();
  await app.startNewChat();
  const reopened = await app.openChat(12);

  setTime('2027-03-01T14:00:00');
  const answered = { ...waiting, conversationId: 12 };
  await app.chatWasUsed(answered.key, answered.conversationId);

  expect(app.isSameChat(answered, reopened)).toBe(true);
  // The reply counts as using the chat, so it is still open 6 hours after it was opened
  setTime('2027-03-01T16:00:00');
  expect((await app.getCurrentChat()).conversationId).toBe(12);
});

// Given two different chats
// When a reply arrives for one of them
// Then it doesn't show up in the other, even if both are new and have no ID yet
test('a reply does not end up in another chat', async () => {
  const app = openApp();
  const first = await app.startNewChat();
  const second = await app.startNewChat();

  expect(app.isSameChat(first, second)).toBe(false);
  expect(app.isSameChat({ ...first, conversationId: 12 }, { ...second, conversationId: 34 })).toBe(false);
});

// Given saved data that can't be read
// When the user opens Chat
// Then they get a new chat instead of a crash
test('broken saved data gives a new chat', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockPhone.saved = 'not JSON';

  const chat = await openApp().getCurrentChat();

  expect(chat.conversationId).toBeNull();
});
