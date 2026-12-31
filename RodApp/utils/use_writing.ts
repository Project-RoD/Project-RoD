import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CurrentChat, getCurrentChat, isSameChat } from './current_chat';
import { askRod, keptFor, openConversation } from './sending';

export type WrittenMessage = {
  key: string;
  /** The number it's saved with. Not there until RoD has answered */
  id?: number;
  you: boolean;
  text: string;
  /** English, at A1 */
  translation?: string | null;
  notSent?: boolean;
};

const newKey = (() => { let n = 0; return () => `written-${n++}`; })();

type Options = {
  /** What RoD says in a new chat. Only shown on the screen, so it costs nothing */
  greeting: { text: string; translation: string | null };
  /** Sent for you when you come from a news article */
  articleQuestion: string;
  /** RoD answered while you were watching */
  onAnswer: (text: string) => void;
};

export function useWriting({ greeting, articleQuestion, onAnswer }: Options) {
  const [phase, setPhase] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [chat, setChat] = useState<CurrentChat | null>(null);
  const [messages, setMessages] = useState<WrittenMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);

  const shown = useRef<CurrentChat | null>(null); // The chat on the screen right now
  const opening = useRef(0); // Goes up each time a chat is opened, so an older answer can't end up in a newer chat

  const show = (next: CurrentChat | null) => {
    shown.current = next;
    setChat(next);
  };

  const load = async () => {
    const mine = ++opening.current;
    setPhase('loading');
    setWaiting(false);
    try {
      const opened = await openConversation();
      if (mine !== opening.current) return;
      const { notSent, draft: written } = keptFor(opened.chat);
      const { article, conversationId } = opened.chat;
      const said: WrittenMessage[] = [
        ...opened.saved.map(({ id, role, content, translation }, i) => (
          { key: `saved-${i}`, id, you: role === 'user', text: content, translation }
        )),
        ...notSent.map((message) => ({ ...message, you: true, notSent: true })),
      ];
      const isNew = opened.saved.length === 0;
      show(opened.chat);
      setMessages(isNew && !article ? [{ key: 'greeting', you: false, ...greeting }, ...said] : said);
      setDraft(written);
      setPhase('ready');
      if (article && conversationId === null && said.length === 0) deliver({ key: newKey(), text: articleQuestion });
    } catch (e) {
      console.warn('Could not open the chat', e);
      if (mine === opening.current) setPhase('failed');
    }
  };

  const deliver = async (message: { key: string; text: string }) => {
    const target = shown.current!;
    const mine = opening.current;
    // A message that is sent again moves to the end, because that is where RoD sees it
    setMessages((before) => [...before.filter(({ key }) => key !== message.key), { ...message, you: true }]);
    setWaiting(true);
    const answer = await askRod(target, message, { talking: false }).catch((e) => {
      console.warn('Could not send the message', e);
      return null;
    });
    if (mine !== opening.current) {
      // The same chat was opened again before the answer came, so get everything that was saved
      const now = { key: target.key, conversationId: answer?.conversationId ?? target.conversationId };
      if (shown.current && isSameChat(now, shown.current)) load();
      return;
    }
    setWaiting(false);
    if (!answer) {
      setMessages((before) => before.map((old) => (old.key === message.key ? { ...old, notSent: true } : old)));
      return;
    }
    show({ ...target, conversationId: answer.conversationId });
    setMessages((before) => [
      ...before.map((old) => (old.key === message.key ? { ...old, id: answer.messageId } : old)),
      { key: newKey(), you: false, text: answer.text, translation: answer.translation },
    ]);
    onAnswer(answer.text);
  };

  const canSend = phase === 'ready' && !waiting;

  const write = (text: string) => {
    setDraft(text);
    if (shown.current) keptFor(shown.current).draft = text;
  };

  const send = () => {
    const text = draft.trim();
    if (!canSend || !text) return;
    write('');
    deliver({ key: newKey(), text });
  };

  const deliverAgain = ({ key, text }: WrittenMessage) => {
    if (canSend) deliver({ key, text });
  };

  // You may have picked another chat in the list, or been away for so long that it's time for a new one
  const openIfChanged = async () => {
    const current = await getCurrentChat();
    if (current.key !== shown.current?.key) load();
  };

  const latest = useRef({ openIfChanged, deliverAgain });
  useEffect(() => { latest.current = { openIfChanged, deliverAgain }; });
  // Always the same function, so the messages aren't drawn again for every letter you type
  const sendAgain = useCallback((message: WrittenMessage) => latest.current.deliverAgain(message), []);
  useFocusEffect(
    useCallback(() => {
      latest.current.openIfChanged();
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'active') latest.current.openIfChanged();
      });
      return () => app.remove();
    }, []),
  );
  useEffect(() => () => {
    opening.current++; // Whatever comes now, nobody is watching
    shown.current = null;
  }, []);

  return { phase, chat, messages, draft, waiting, canSend, write, send, sendAgain, load };
}
