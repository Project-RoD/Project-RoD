import { useCallback, useEffect, useRef, useState } from 'react';
import { readItem, saveItem } from './storage';

/** Something that is on or off, and is remembered on this phone. */
export function useSavedSwitch(key: string, first: boolean): [boolean, (on: boolean) => void] {
  const [isOn, setIsOn] = useState(first);
  const changed = useRef(false);

  useEffect(() => {
    readItem(key)
      .then((saved) => { if (saved !== null && !changed.current) setIsOn(saved === 'on'); })
      .catch((e) => console.warn(`Could not read ${key}`, e));
  }, [key]);

  const change = useCallback((on: boolean) => {
    changed.current = true;
    setIsOn(on);
    saveItem(key, on ? 'on' : 'off').catch((e) => console.warn(`Could not save ${key}`, e));
  }, [key]);

  return [isOn, change];
}
