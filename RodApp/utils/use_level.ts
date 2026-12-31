import { useState } from 'react';
import { getLevel } from './talk_api';
import { useOnOpen } from './use_on_open';

/** The user's level. undefined until we know, and null if it can't be fetched. */
export function useLevel(): string | null | undefined {
  const [level, setLevel] = useState<string | null>();
  useOnOpen(() => {
    getLevel().then(setLevel, (e) => {
      console.warn('Could not get the level', e);
      setLevel((before) => before ?? null);
    });
  });
  return level;
}
