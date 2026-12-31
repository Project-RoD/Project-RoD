import { useEffect, useState } from 'react';
import { compare, Correction } from './corrections';
import { getCorrections } from './talk_api';

// The grammar check starts when RoD has answered, and takes a few seconds. Asking costs nothing
const ASK_AFTER = [0, 2000, 4000, 7000, 12000, 20000];

/** By the number of the message. null if there is nothing to show */
type Corrections = Record<number, Correction | null>;

/** The corrections in a chat. newest: the number of your newest message, which may get one soon. */
export function useCorrections(conversationId: number | null, newest: number | undefined): Corrections {
  const [found, setFound] = useState<{ chat: number | null; corrections: Corrections }>({ chat: null, corrections: {} });

  useEffect(() => {
    if (conversationId === null || newest === undefined) return;
    let isOpen = true;
    const look = async () => {
      try {
        const saved = await getCorrections(conversationId);
        if (!isOpen) return;
        if (saved.some(({ messageId }) => messageId === newest)) timers.forEach(clearTimeout);
        setFound((before) => {
          const known = before.chat === conversationId ? before.corrections : {};
          const isNew = saved.filter(({ messageId }) => !(messageId in known));
          if (!isNew.length && before.chat === conversationId) return before;
          // The ones we know stay the same objects, so their messages aren't drawn again
          return {
            chat: conversationId,
            corrections: { ...known, ...Object.fromEntries(isNew.map((one) => [one.messageId, compare(one)])) },
          };
        });
      } catch (e) {
        console.warn('Could not get the corrections', e); // The conversation works without them
      }
    };
    const timers = ASK_AFTER.map((time) => setTimeout(look, time));
    return () => {
      isOpen = false;
      timers.forEach(clearTimeout);
    };
  }, [conversationId, newest]);

  return found.chat === conversationId ? found.corrections : NONE;
}

const NONE: Corrections = {};
