import { useSyncExternalStore } from 'react';

/** undefined until we know, and null if it can't be fetched */
export type Level = string | null | undefined;

// Shared by every screen, so a new level shows everywhere at once. It also decides the language of the app
let shown: Level;
const listeners = new Set<() => void>();

export const getShownLevel = () => shown;

export function showLevel(level: Level) {
  shown = level;
  listeners.forEach((listener) => { listener(); });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The level on the screen right now, without fetching it. */
export const useShownLevel = () => useSyncExternalStore(subscribe, getShownLevel);
