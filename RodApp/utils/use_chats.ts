import { useEffect, useRef, useState } from 'react';
import { groupOf, Group } from './chat_dates';
import { getChats, renameChat } from './talk_api';

export type Chat = {
  id: number;
  /** null until RoD or the user has given it a name */
  title: string | null;
  lastMessage: string;
  lastUsed: Date;
  /** The new name is here, but not saved. The user can try again */
  notSaved?: boolean;
};

const GROUPS: Group[] = ['today', 'thisWeek', 'earlier'];

/** The list of chats, and giving them new names. */
export function useChats() {
  const [chats, setChats] = useState<Chat[] | 'loading' | 'failed'>('loading');
  const [isRenaming, setIsRenaming] = useState(false);
  const [writing, setWriting] = useState<{ id: number; name: string } | null>(null); // The name you are writing right now

  const get = () => getChats().then(setChats, (e) => {
    console.warn('Could not get the chats', e);
    setChats('failed');
  });
  useEffect(() => { get(); }, []);
  const load = () => {
    setChats('loading');
    get();
  };

  const list = Array.isArray(chats) ? chats : [];
  const change = (id: number, changes: Partial<Chat>) => setChats((before) => (
    Array.isArray(before) ? before.map((chat) => (chat.id === id ? { ...chat, ...changes } : chat)) : before
  ));

  const save = async (id: number, title: string) => {
    change(id, { title, notSaved: false });
    try {
      await renameChat(id, title);
    } catch (e) {
      console.warn('Could not save the name', e);
      change(id, { notSaved: true });
    }
  };

  /** Saves the name you are writing, if there is one. An empty name means that you keep the old one. */
  const finishName = () => {
    if (!writing) return;
    setWriting(null);
    const name = writing.name.trim();
    if (name && name !== list.find(({ id }) => id === writing.id)?.title) save(writing.id, name);
  };

  const startName = ({ id, title }: Chat) => {
    if (writing?.id === id) return;
    finishName();
    setWriting({ id, name: title ?? '' });
  };

  const switchRenaming = () => {
    finishName();
    setIsRenaming(!isRenaming);
  };

  // Also when you leave the screen in the middle of a name
  const latest = useRef(finishName);
  useEffect(() => { latest.current = finishName; });
  useEffect(() => () => latest.current(), []);

  return {
    phase: Array.isArray(chats) ? 'ready' as const : chats,
    groups: GROUPS.map((group) => ({ group, data: list.filter(({ lastUsed }) => groupOf(lastUsed) === group) }))
      .filter(({ data }) => data.length > 0),
    isRenaming, writing, load, switchRenaming, startName, finishName,
    writeName: (name: string) => setWriting(writing && { ...writing, name }),
    saveAgain: ({ id, title }: Chat) => title && save(id, title),
  };
}
