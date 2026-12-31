import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Correction } from './corrections';
import { readItem, saveItem } from './storage';

// The numbers of the messages whose corrections you have seen. Only the highest one isn't enough:
// a newer correction in one chat says nothing about an older one in another
const KEY = 'rod_corrections_seen_v2';
let seen: ReadonlySet<number> | null = null;

async function getSeen(): Promise<ReadonlySet<number>> {
  try {
    seen ??= new Set<number>(JSON.parse(await readItem(KEY) ?? '[]'));
  } catch (e) {
    console.warn('Could not read which corrections are seen', e);
  }
  return seen ?? new Set();
}

/** Call this when the list shows these corrections. */
export async function markSeen(messageIds: number[]) {
  const before = await getSeen();
  if (messageIds.every((id) => before.has(id))) return;
  seen = new Set([...before, ...messageIds]);
  await saveItem(KEY, JSON.stringify([...seen])).catch((e) => console.warn('Could not save which corrections are seen', e));
}

/** If there is a correction the user hasn't looked at in the list yet. */
export function useHasNew(corrections: Record<number, Correction | null>): boolean {
  const [known, setKnown] = useState<ReadonlySet<number> | null>(null);
  useFocusEffect(useCallback(() => { getSeen().then(setKnown); }, []));
  return known !== null
    && Object.entries(corrections).some(([id, correction]) => correction && !known.has(Number(id)));
}
