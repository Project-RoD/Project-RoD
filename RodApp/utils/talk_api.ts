import { File } from 'expo-file-system';
import { ENDPOINTS } from '../constants/config';
import type { SavedCorrection } from './corrections';
import { CurrentChat } from './current_chat';
import { getOrCreateUserId } from './user_manager';

// What the app asks the backend for. Everything here throws if it fails.

const LONGEST_WAIT = 40 * 1000; // The buttons are hidden while RoD thinks, so it must not wait forever

export type SavedMessage = { id: number; role: 'user' | 'assistant'; content: string; translation?: string | null };
export type Answer = {
  text: string;
  translation: string | null;
  conversationId: number;
  /** The message RoD answered */
  messageId: number;
};
/** A new chat has no title yet */
export type SavedChat = { id: number; title: string | null; lastMessage: string; lastUsed: Date };
export type Article = {
  link: string;
  title: string;
  summary: string;
  picture: string | null;
  /** The same one for lists, so they load fast */
  smallPicture: string | null;
  /** null until it has been rated */
  level: string | null;
  /** 'bokmål' or 'nynorsk'. null if we don't know */
  language: string | null;
  /** When NRK published it. null for the few without a date */
  published: Date | null;
};
export type SpokenWord = { text: string; start: number; end: number }; // In seconds
export type Voice = { url: string; words: SpokenWord[] };

/** The messages of a chat, or null if the chat no longer exists. */
export async function getMessages(conversationId: number): Promise<SavedMessage[] | null> {
  const { id } = await getOrCreateUserId();
  const response = await ask(`${ENDPOINTS.GET_CHAT}/${conversationId}?user_id=${id}`);
  if (response.status === 404) return null;
  return (await read(response)).messages;
}

/** The corrections in a chat, or in all of them. The newest first. The check runs after RoD has answered, so a new one comes a few seconds later. */
export async function getCorrections(conversationId: number | null): Promise<SavedCorrection[]> {
  const { id } = await getOrCreateUserId();
  const chat = conversationId === null ? '' : `/${conversationId}`;
  const { feedback } = await read(await ask(`${ENDPOINTS.FEEDBACK}${chat}?user_id=${id}`));
  return feedback.map((item: { message_id: number; user_text: string; correction: string; explanation: string }) => ({
    messageId: item.message_id, said: item.user_text, right: item.correction, reason: item.explanation,
  }));
}

/** Every chat. The one that was used last comes first. */
export async function getChats(): Promise<SavedChat[]> {
  const { id: userId } = await getOrCreateUserId();
  const { conversations } = await read(await ask(`${ENDPOINTS.HISTORY}/${userId}`));
  return conversations.map((chat: { id: number; title: string | null; last_message: string; date: string }) => ({
    id: chat.id, title: chat.title, lastMessage: chat.last_message, lastUsed: new Date(chat.date),
  }));
}

export async function renameChat(id: number, title: string) {
  const { id: userId } = await getOrCreateUserId();
  await read(await post(`${ENDPOINTS.CONVERSATIONS}/${id}`, { user_id: userId, title }, 'PATCH'));
}

/** The saved news. The backend then looks for more, so new articles and levels come the next time. */
export async function getNews(): Promise<Article[]> {
  const { articles } = await read(await ask(ENDPOINTS.MEDIA_NEWS));
  return articles.map((article: {
    link: string; title: string; summary: string; image_url: string | null; small_image_url?: string | null;
    level: string | null; language?: string | null; published_at: string | null;
  }) => ({
    link: article.link, title: article.title, summary: article.summary, picture: article.image_url,
    smallPicture: article.small_image_url ?? article.image_url, level: article.level,
    language: article.language ?? null,
    published: article.published_at ? new Date(article.published_at) : null,
  }));
}

/** How many days in a row the user has practised. */
export async function getStreak(): Promise<number> {
  const { id } = await getOrCreateUserId();
  return (await read(await ask(`${ENDPOINTS.USER_STREAK}/${id}`))).streak;
}

export async function getLevel(): Promise<string> {
  const { id } = await getOrCreateUserId();
  return (await read(await ask(`${ENDPOINTS.USER_LEVEL}/${id}`))).level;
}

export async function saveLevel(level: string) {
  const { id } = await getOrCreateUserId();
  await read(await post(ENDPOINTS.USER_LEVEL, { user_id: id, level }));
}

/** Counts today as a day with practice. Talking and writing with RoD already do. */
export async function savePractice() {
  const { id } = await getOrCreateUserId();
  await read(await post(ENDPOINTS.USER_ACTIVITY, { user_id: id, level: 'game' }));
}

/** What the user said, or null if there were no words in the recording. */
export async function getWords(recording: string): Promise<string | null> {
  const body = new FormData();
  body.append('audio_file', new File(recording) as unknown as Blob);
  const response = await ask(ENDPOINTS.TRANSCRIBE, { method: 'POST', body });
  if (response.status === 422) return null;
  return (await read(response)).text || null;
}

/** RoD's answer. It's shorter when you are talking. */
export async function getAnswer(chat: CurrentChat, message: string, talking: boolean): Promise<Answer> {
  const { id } = await getOrCreateUserId();
  const isNew = chat.conversationId === null;
  const answer = await read(await post(ENDPOINTS.CHAT, {
    user_id: id,
    message,
    conversation_id: chat.conversationId,
    force_new: isNew,
    context_data: isNew ? chat.article : null,
    talking,
  }));
  return {
    text: answer.content,
    translation: answer.translation ?? null,
    conversationId: answer.conversation_id,
    messageId: answer.user_message_id,
  };
}

export async function getVoice(text: string): Promise<Voice> {
  return read(await post(ENDPOINTS.SYNTHESIZE, { text }));
}

function post(url: string, body: object, method = 'POST') {
  return ask(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

async function ask(url: string, options: RequestInit = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), LONGEST_WAIT);
  try {
    return await fetch(url, { ...options, signal: stop.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function read(response: Response) {
  if (!response.ok) throw new Error(`The backend answered ${response.status}`);
  return response.json();
}
