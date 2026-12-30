import * as Crypto from 'expo-crypto';
import { readItem, saveItem } from './storage';

const CURRENT_CHAT_KEY = 'rod_current_chat_v1';
const HOUR = 60 * 60 * 1000;

// After this long without messages, Chat opens a new chat instead of the last one
const TIMEOUT = 5 * HOUR;

export interface Article {
  title: string;
  summary: string;
}

export interface CurrentChat {
  key: string; // Tells chats apart before the server has given them an ID
  conversationId: number | null; // null until RoD has replied for the first time
  article: Article | null; // The news article a new chat is about
  lastUsed: number;
}

let current: CurrentChat | null = null;

/** The chat to show: the one the user left, or a new one if that was too long ago. */
export async function getCurrentChat(): Promise<CurrentChat> {
  if (!current) {
    const saved = await readSavedChat();
    current ??= saved; // Unless the user opened a chat while we were reading
  }
  if (current && Date.now() - current.lastUsed < TIMEOUT) return current;
  return startNewChat();
}

export function startNewChat(article: Article | null = null) {
  return setCurrentChat({ key: Crypto.randomUUID(), conversationId: null, article, lastUsed: Date.now() });
}

export function openChat(conversationId: number) {
  // Already open: keep the key, so a reply on its way still finds the chat
  if (current?.conversationId === conversationId) return setCurrentChat({ ...current, lastUsed: Date.now() });
  return setCurrentChat({ key: Crypto.randomUUID(), conversationId, article: null, lastUsed: Date.now() });
}

type ChatId = Pick<CurrentChat, 'key' | 'conversationId'>;

/** A chat gets a new key when the user leaves it and opens it again, but its ID stays the same. */
export function isSameChat(a: ChatId, b: ChatId) {
  return a.key === b.key || (a.conversationId !== null && a.conversationId === b.conversationId);
}

/** Call this after each reply, so the timeout starts over. Gives back the chat, unless another one is open now. */
export async function chatWasUsed(key: string, conversationId: number) {
  if (!current || !isSameChat(current, { key, conversationId })) return null;
  return setCurrentChat({ ...current, conversationId, lastUsed: Date.now() });
}

async function setCurrentChat(chat: CurrentChat) {
  current = chat;
  try {
    const { key, conversationId, lastUsed } = chat;
    await saveItem(CURRENT_CHAT_KEY, JSON.stringify({ key, conversationId, lastUsed }));
  } catch (e) {
    console.warn('Could not save the current chat', e); // It still works until the app is closed
  }
  return chat;
}

async function readSavedChat(): Promise<CurrentChat | null> {
  try {
    const saved = await readItem(CURRENT_CHAT_KEY);
    return saved ? { article: null, ...JSON.parse(saved) } : null;
  } catch (e) {
    console.warn('Could not read the current chat', e);
    return null;
  }
}
