import { DeviceEventEmitter } from 'react-native';
import { chatWasUsed, CurrentChat, getCurrentChat, isSameChat, startNewChat } from './current_chat';
import { Answer, getAnswer, getMessages, SavedMessage } from './talk_api';

// Everything here lives outside the screens, so nothing is lost when you switch between Skriv and Snakk,
// or leave the conversation for a moment. It's gone when the app is closed.

export type NotSent = { key: string; text: string };

type Kept = {
  chat: Pick<CurrentChat, 'key' | 'conversationId'>;
  /** Written, but not sent yet */
  draft: string;
  /** Messages that didn't get through, both written and spoken */
  notSent: NotSent[];
  /** Finished when RoD has answered, or when it failed */
  sending: Promise<unknown> | null;
};
const kept: Kept[] = [];

export function keptFor(chat: Kept['chat']): Kept {
  let found = kept.find((one) => isSameChat(one.chat, chat));
  if (!found) kept.push(found = { chat, draft: '', notSent: [], sending: null });
  // A new chat gets its ID from the first answer
  if (chat.conversationId !== null) found.chat = { key: chat.key, conversationId: chat.conversationId };
  return found;
}

/** Sends a message. Throws if RoD couldn't answer. Then the backend hasn't saved it either. */
export function askRod(chat: CurrentChat, message: NotSent, { talking }: { talking: boolean }): Promise<Answer> {
  const mine = keptFor(chat);
  const ask = async () => {
    forgetNotSent(chat, message.key);
    try {
      const answer = await getAnswer(chat, message.text, talking);
      keptFor({ key: chat.key, conversationId: answer.conversationId });
      await chatWasUsed(chat.key, answer.conversationId);
      DeviceEventEmitter.emit('streakUpdate');
      return answer;
    } catch (e) {
      mine.notSent.push({ key: message.key, text: message.text });
      throw e;
    }
  };
  const answer = ask();
  mine.sending = answer.catch(() => {});
  return answer;
}

export function forgetNotSent(chat: CurrentChat, key: string) {
  const mine = keptFor(chat);
  mine.notSent = mine.notSent.filter((message) => message.key !== key);
}

/** The chat you are in, and what has been said. If RoD is still answering, it waits for that first. */
export async function openConversation(): Promise<{ chat: CurrentChat; saved: SavedMessage[] }> {
  let chat = await getCurrentChat();
  const { sending } = keptFor(chat);
  if (sending) {
    await sending;
    chat = await getCurrentChat();
  }
  if (chat.conversationId === null) return { chat, saved: [] };
  const saved = await getMessages(chat.conversationId);
  if (saved === null) return { chat: await startNewChat(), saved: [] }; // The old one no longer exists
  return { chat, saved };
}
