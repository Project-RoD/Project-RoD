import { useCallback, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { dayOf, Game, isFinished, wordOf } from './ordle';
import { readItem, saveItem } from './storage';
import { savePractice } from './talk_api';

const KEY = 'rod_ordle_v1';
let current: Game | null = null;

async function readSaved(): Promise<Game | null> {
  try {
    return JSON.parse(await readItem(KEY) ?? 'null');
  } catch (e) {
    console.warn('Could not read the word game', e);
    return null;
  }
}

async function save(game: Game) {
  current = game;
  await saveItem(KEY, JSON.stringify(game)).catch((e) => console.warn('Could not save the word game', e));
}

/** Today's game, with the guesses so far. */
async function getGame(): Promise<Game> {
  const day = dayOf(new Date());
  if (current?.day !== day) {
    const saved = await readSaved();
    if (current?.day !== day) current = saved?.day === day ? saved : { day, word: wordOf(day), guesses: [], isCounted: false };
  }
  return current;
}

/** A finished game counts as practice that day, also when you lose. Without a connection, it tries again later. */
async function countPractice(game: Game) {
  if (!isFinished(game) || game.isCounted || game.day !== dayOf(new Date())) return;
  try {
    await savePractice();
    await save({ ...game, isCounted: true });
    DeviceEventEmitter.emit('streakUpdate');
  } catch (e) {
    console.warn('Could not count the word game as practice', e);
  }
}

/** Today's Ordle, or null until it is read. After midnight, the new word comes the next time you open it. */
export function useOrdle() {
  const [game, setGame] = useState(current); // Yesterday's game is replaced right away

  useFocusEffect(useCallback(() => {
    const open = async () => {
      const today = await getGame();
      setGame(today);
      countPractice(today);
    };
    open();
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') open(); });
    return () => appState.remove();
  }, []));

  const guess = async (word: string) => {
    if (!game || isFinished(game)) return;
    const next = { ...game, guesses: [...game.guesses, word] };
    setGame(next);
    await save(next);
    countPractice(next);
  };

  return { game, guess };
}
