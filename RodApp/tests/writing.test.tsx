import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { AppState } from 'react-native';
import { createRoot } from 'test-renderer';
import { getCurrentChat, openChat, startNewChat } from '../utils/current_chat';
import { askRod, openConversation } from '../utils/sending';
import type { Answer, SavedMessage } from '../utils/talk_api';
import { useWriting } from '../utils/use_writing';

let mockNextKey = 1;
jest.mock('expo-crypto', () => ({ randomUUID: () => `chat-${mockNextKey++}` }));
jest.mock('../utils/storage', () => ({ readItem: async () => null, saveItem: async () => {} }));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (onFocus: () => void) => useEffect(onFocus, [onFocus]) };
});

const mockApi = {
  getMessages: jest.fn<(id: number) => Promise<SavedMessage[] | null>>(),
  getAnswer: jest.fn<(chat: unknown, text: string, talking: boolean) => Promise<Answer>>(),
};
jest.mock('../utils/talk_api', () => ({
  getMessages: (id: number) => mockApi.getMessages(id),
  getAnswer: (chat: unknown, text: string, talking: boolean) => mockApi.getAnswer(chat, text, talking),
}));

// An answer that comes when the test says so
function answerLater() {
  let answer!: (answer: Answer) => void, fail!: () => void;
  mockApi.getAnswer.mockReturnValueOnce(new Promise((resolve, reject) => {
    answer = resolve;
    fail = () => reject(new Error('No connection'));
  }));
  return { answer: () => act(async () => answer(ANSWER)), fail: () => act(async () => fail()) };
}

const ANSWER: Answer = { text: 'Så fint!', translation: 'How nice!', conversationId: 0, messageId: 12 };
const SAVED: SavedMessage[] = [
  { id: 10, role: 'user', content: 'Hei' }, { id: 11, role: 'assistant', content: 'Hei, Kari!', translation: 'Hi, Kari!' },
];

let skriv: ReturnType<typeof useWriting>;
let root: ReturnType<typeof createRoot> | null = null;
let comeBackToTheApp: () => void;
const onAnswer = jest.fn();
const look = (now: typeof skriv) => { skriv = now; };
function Skriv() {
  look(useWriting({ greeting: { text: 'Hei!', translation: 'Hi!' }, articleQuestion: 'Hva handler den om?', onAnswer }));
  return null;
}
const open = async () => {
  root = createRoot();
  await act(async () => { root!.render(<Skriv />); });
};
const close = async () => {
  await act(async () => { root?.unmount(); });
  root = null;
};
const type = (text: string) => act(async () => { skriv.write(text); });
const send = async (text: string) => {
  await type(text);
  await act(async () => { skriv.send(); });
};
const texts = () => skriv.messages.map((message) => message.text);
const notSent = () => skriv.messages.filter((message) => message.notSent).map((message) => message.text);

beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, tell) => {
    comeBackToTheApp = () => tell('active');
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  onAnswer.mockReset();
  mockApi.getMessages.mockReset().mockResolvedValue(SAVED);
  ANSWER.conversationId += 1; // Each test has its own chat
  mockApi.getAnswer.mockReset().mockResolvedValue(ANSWER);
  await startNewChat();
});
afterEach(close);

// Given a new chat
// When Skriv opens
// Then RoD says hello, without asking the AI
test('a new chat starts with a greeting that costs nothing', async () => {
  await open();

  expect(skriv.phase).toBe('ready');
  expect(texts()).toEqual(['Hei!']);
  expect(mockApi.getAnswer).not.toHaveBeenCalled();
});

// Given a new chat
// When the user writes something and sends it
// Then the field is empty, RoD answers with a translation, and the next message goes to the same chat
test('writing with RoD', async () => {
  await open();
  await send('  Jeg var ute ');

  expect(skriv.draft).toBe('');
  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint!']);
  expect(skriv.messages[2]).toMatchObject({ you: false, translation: 'How nice!' });
  expect(onAnswer).toHaveBeenCalledWith('Så fint!');

  await send('Ja');
  expect(mockApi.getAnswer).toHaveBeenLastCalledWith(
    expect.objectContaining({ conversationId: ANSWER.conversationId }), 'Ja', false,
  );
});

// Given RoD is writing an answer
// When the user writes the next message and tries to send it
// Then it stays in the field until RoD has answered
test('you can write while RoD answers, but not send', async () => {
  const rod = answerLater();
  await open();
  await send('Hei');
  expect(skriv.waiting).toBe(true);

  await send('Er du der?');
  expect(mockApi.getAnswer).toHaveBeenCalledTimes(1);
  expect(skriv.draft).toBe('Er du der?');

  await rod.answer();
  expect(skriv.waiting).toBe(false);
  expect(skriv.draft).toBe('Er du der?');
  await act(async () => { skriv.send(); });
  expect(mockApi.getAnswer).toHaveBeenCalledTimes(2);
});

// Given a field with only spaces
// When the user sends it
// Then nothing happens
test('an empty message is not sent', async () => {
  await open();
  await send('   ');

  expect(mockApi.getAnswer).not.toHaveBeenCalled();
});

// Given a message that couldn't be sent
// When the user leaves, comes back and tries again
// Then the message was still there, and it is sent once
test('a message that was not sent stays, and can be sent again', async () => {
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await open();
  await send('Jeg var ute');
  expect(notSent()).toEqual(['Jeg var ute']);
  expect(skriv.waiting).toBe(false);
  expect(onAnswer).not.toHaveBeenCalled();

  await close();
  await open();
  expect(texts()).toEqual(['Hei!', 'Jeg var ute']);
  expect(notSent()).toEqual(['Jeg var ute']);

  await act(async () => { skriv.sendAgain(skriv.messages[1]); });
  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint!']);
  expect(notSent()).toEqual([]);

  await close();
  await open();
  expect(texts()).toEqual(['Hei', 'Hei, Kari!']); // Only what the backend has saved
});

// Given a message that wasn't sent, and a newer one that was
// When the user sends the first one again
// Then it moves to the end, which is where RoD sees it
test('a message that is sent again comes last', async () => {
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await open();
  await send('En');
  await send('To');
  expect(texts()).toEqual(['Hei!', 'En', 'To', 'Så fint!']);

  await act(async () => { skriv.sendAgain(skriv.messages[1]); });
  expect(texts()).toEqual(['Hei!', 'To', 'Så fint!', 'En', 'Så fint!']);
});

// Given a message that is half written
// When the user goes to Snakk and comes back
// Then it is still in the field. In another chat, the field is empty
test('half-written text is still there', async () => {
  await open();
  await type('Jeg har');
  await close();
  await open();
  expect(skriv.draft).toBe('Jeg har');

  await close();
  await startNewChat();
  await open();
  expect(skriv.draft).toBe('');
});

// Given a message in a new chat, which RoD is still answering
// When the user goes to Snakk, or leaves and comes back
// Then the conversation opens when the answer is there, so nothing is missing and no second chat is started
test('switching while RoD answers', async () => {
  const rod = answerLater();
  await open();
  await send('Hei');
  await close();

  const snakk = openConversation();
  await open();
  expect(skriv.phase).toBe('loading');

  await rod.answer();
  expect((await snakk).chat.conversationId).toBe(ANSWER.conversationId);
  expect(skriv.phase).toBe('ready');
  expect(texts()).toEqual(['Hei', 'Hei, Kari!']);
  expect(onAnswer).not.toHaveBeenCalled(); // Nobody was watching when it came
});

// Given something said in Snakk, which didn't get through
// When the user switches to Skriv
// Then it is there, and can be sent again
test('something said in Snakk that was not sent is there in Skriv', async () => {
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await expect(askRod(await getCurrentChat(), { key: 'said', text: 'Jeg var ute' }, { talking: true })).rejects.toThrow();
  await open();
  expect(texts()).toEqual(['Hei!', 'Jeg var ute']);
  expect(notSent()).toEqual(['Jeg var ute']);

  await act(async () => { skriv.sendAgain(skriv.messages[1]); });
  expect(texts()).toEqual(['Hei!', 'Jeg var ute', 'Så fint!']);
  expect(notSent()).toEqual([]);
});

// Given messages on the screen
// When the user types
// Then the messages get the same function to send again, or all of them are drawn again for every letter
test('typing does not draw the messages again', async () => {
  await open();
  const { sendAgain, messages } = skriv;
  await type('H');

  expect(skriv.sendAgain).toBe(sendAgain);
  expect(skriv.messages).toBe(messages);
});

// Given a chat with old messages
// When it is opened
// Then every message from RoD has its translation, and nothing is read aloud
test('an old chat keeps its translations and is quiet', async () => {
  await openChat(500);
  await open();

  expect(skriv.messages.map(({ you, text, translation }) => [you, text, translation])).toEqual([
    [true, 'Hei', undefined], [false, 'Hei, Kari!', 'Hi, Kari!'],
  ]);
  expect(onAnswer).not.toHaveBeenCalled();
});

// Given RoD is answering in one chat
// When the user opens another chat from the list, and then the answer comes
// Then it doesn't end up in the wrong chat, and isn't read aloud
test('an answer never ends up in another chat', async () => {
  const rod = answerLater();
  await open();
  await send('Hei');
  await openChat(501);
  await act(async () => comeBackToTheApp());
  expect(texts()).toEqual(['Hei', 'Hei, Kari!']);
  expect(skriv.waiting).toBe(false);

  await rod.answer();
  expect(texts()).toEqual(['Hei', 'Hei, Kari!']);
  expect(onAnswer).not.toHaveBeenCalled();
});

// Given a news article
// When the user taps "Diskuter med RoD"
// Then the question is sent for them, without a greeting. If it fails, it isn't sent again by itself
test('discussing an article', async () => {
  mockApi.getAnswer.mockRejectedValueOnce(new Error('No connection'));
  await startNewChat({ title: 'Ny bro', summary: 'Den åpner i mai.' });
  await open();
  expect(texts()).toEqual(['Hva handler den om?']);
  expect(mockApi.getAnswer).toHaveBeenCalledWith(
    expect.objectContaining({ article: { title: 'Ny bro', summary: 'Den åpner i mai.' } }), 'Hva handler den om?', false,
  );

  await close();
  await open();
  expect(notSent()).toEqual(['Hva handler den om?']);
  expect(mockApi.getAnswer).toHaveBeenCalledTimes(1);
});

// Given a chat that can't be loaded
// When the user tries again
// Then it opens
test('old messages that do not load', async () => {
  mockApi.getMessages.mockRejectedValueOnce(new Error('No connection'));
  await openChat(502);
  await open();
  expect(skriv.phase).toBe('failed');

  await act(async () => { skriv.load(); });
  expect(texts()).toEqual(['Hei', 'Hei, Kari!']);
});

// Given a chat that no longer exists
// When it is opened
// Then the user gets a new one
test('a chat that is gone becomes a new chat', async () => {
  mockApi.getMessages.mockResolvedValue(null);
  await openChat(503);
  await open();

  expect(texts()).toEqual(['Hei!']);
  expect((await getCurrentChat()).conversationId).toBeNull();
});

// Given an old chat, and a new message in it
// When RoD answers
// Then every message has the number it's saved with, so a correction ends up in the right one
test('messages know the number they are saved with', async () => {
  await openChat(40);
  await open();
  await send('Jeg skal butikken');

  expect(skriv.messages.map(({ text, id }) => [text, id])).toEqual([
    ['Hei', 10], ['Hei, Kari!', 11], ['Jeg skal butikken', 12], ['Så fint!', undefined],
  ]);
});
