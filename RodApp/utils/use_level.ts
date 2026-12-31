import { useSyncExternalStore } from 'react';
import { getLevel, saveLevel } from './talk_api';
import { useOnOpen } from './use_on_open';

// Shared by every screen, so a new level shows everywhere at once. undefined until we know, null if it can't be fetched
type Level = string | null | undefined;
let shown: Level;
let saved: Level; // What the backend has
let saving = 0;
let lastSave: Promise<unknown> = Promise.resolve();

const listeners = new Set<() => void>();
function show(level: Level) {
  shown = level;
  listeners.forEach((listener) => { listener(); });
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function load() {
  try {
    const level = await getLevel();
    if (saving > 0) return; // The user has just picked another one
    saved = level;
    show(level);
  } catch (e) {
    console.warn('Could not get the level', e);
    if (shown === undefined) show(null);
  }
}

/** The user's level. undefined until we know, and null if it can't be fetched. */
export function useLevel(): Level {
  useOnOpen(load);
  return useSyncExternalStore(subscribe, () => shown);
}

/** Shows the new level at once. If it can't be saved, the old one comes back and this throws. */
export async function changeLevel(level: string) {
  show(level);
  saving++;
  // One at a time, so the last one the user picked is also the last one that is saved
  const save = lastSave.then(() => saveLevel(level));
  lastSave = save.catch(() => {});
  try {
    await save;
    saved = level;
  } catch (e) {
    if (shown === level) show(saved);
    throw e;
  } finally {
    saving--;
  }
}
