import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Correction } from './corrections';
import { readItem, saveItem } from './storage';

// Messages get higher and higher numbers, so the newest one you have seen a correction for is all we need to remember
const KEY = 'rod_corrections_seen_v1';
let seen: number | null = null;

async function getSeen(): Promise<number> {
  try {
    seen ??= Number(await readItem(KEY)) || 0;
  } catch (e) {
    console.warn('Could not read which corrections are seen', e);
  }
  return seen ?? 0;
}

/** Call this when the user looks at the list. */
export async function markSeen(messageIds: number[]) {
  const newest = Math.max(await getSeen(), ...messageIds);
  if (newest === seen) return;
  seen = newest;
  await saveItem(KEY, String(newest)).catch((e) => console.warn('Could not save which corrections are seen', e));
}

/** If there is a correction the user hasn't looked at in the list yet. */
export function useHasNew(corrections: Record<number, Correction | null>): boolean {
  const [newestSeen, setNewestSeen] = useState<number | null>(null);
  useFocusEffect(useCallback(() => { getSeen().then(setNewestSeen); }, []));
  return newestSeen !== null
    && Object.entries(corrections).some(([id, correction]) => correction && Number(id) > newestSeen);
}
