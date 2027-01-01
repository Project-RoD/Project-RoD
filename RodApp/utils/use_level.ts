import { getShownLevel, Level, showLevel, useShownLevel } from './shown_level';
import { readItem, saveItem } from './storage';
import { getLevel, saveLevel } from './talk_api';
import { useOnOpen } from './use_on_open';

const LEVEL_KEY = 'rod_level_v1';

let saved: Level; // What the backend has
let saving = 0;
let lastSave: Promise<unknown> = Promise.resolve();

/** Before the first screen, so the app starts in the right language, also without a connection. Never throws. */
export async function loadLastLevel() {
  const level = await readItem(LEVEL_KEY).catch((e) => console.warn('Could not read the last level', e));
  if (!level || getShownLevel() !== undefined) return;
  saved = level;
  showLevel(level);
}

function setSaved(level: string) {
  if (level === saved) return;
  saved = level;
  saveItem(LEVEL_KEY, level).catch((e) => console.warn('Could not remember the level', e));
}

async function load() {
  try {
    const level = await getLevel();
    if (saving > 0) return; // The user has just picked another one
    setSaved(level);
    showLevel(level);
  } catch (e) {
    console.warn('Could not get the level', e);
    if (getShownLevel() === undefined) showLevel(null);
  }
}

/** The user's level. undefined until we know, and null if it can't be fetched. */
export function useLevel(): Level {
  useOnOpen(load);
  return useShownLevel();
}

/** Shows the new level at once. If it can't be saved, the old one comes back and this throws. */
export async function changeLevel(level: string) {
  showLevel(level);
  saving++;
  // One at a time, so the last one the user picked is also the last one that is saved
  const save = lastSave.then(() => saveLevel(level));
  lastSave = save.catch(() => {});
  try {
    await save;
    setSaved(level);
  } catch (e) {
    if (getShownLevel() === level) showLevel(saved);
    throw e;
  } finally {
    saving--;
  }
}
