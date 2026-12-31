import { ANSWERS } from '../constants/word_list';

export const LETTERS = 5;
export const TRIES = 6;

export type LetterResult = 'correct' | 'present' | 'absent';

export type Game = {
  /** The day on this phone, such as 2026-12-31 */
  day: string;
  /** Saved too, so a new list of words in an update can't change the word in the middle of a game */
  word: string;
  guesses: string[];
  /** If the backend knows that you practised today */
  isCounted: boolean;
};

/** How each letter in a guess should be coloured. */
export function checkGuess(guess: string, solution: string): LetterResult[] {
  const letters = [...guess];
  const result: LetterResult[] = letters.map((letter, i) => (letter === solution[i] ? 'correct' : 'absent'));

  // Each letter in the word can only be used once, and the ones in the right place go first
  const unused = [...solution].filter((_, i) => result[i] !== 'correct');

  letters.forEach((letter, i) => {
    const match = unused.indexOf(letter);
    if (result[i] === 'correct' || match === -1) return;
    result[i] = 'present';
    unused.splice(match, 1);
  });

  return result;
}

/** The best result for each letter so far, for the keyboard. */
export function lettersTried({ guesses, word }: Game): Record<string, LetterResult> {
  const best: Record<string, LetterResult> = {};
  const order: LetterResult[] = ['absent', 'present', 'correct'];
  for (const guess of guesses) {
    checkGuess(guess, word).forEach((result, i) => {
      if (order.indexOf(result) > order.indexOf(best[guess[i]])) best[guess[i]] = result;
    });
  }
  return best;
}

export const isSolved = ({ guesses, word }: Game) => guesses.at(-1) === word;
export const isFinished = (game: Game) => isSolved(game) || game.guesses.length >= TRIES;

export function dayOf(date: Date): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// Jumps around in the list, so the words don't come in alphabetical order. Every word comes once before the first one
// comes back, as long as the length of the list can't be divided by this number
const STEP = 163;

/** The same word for everyone on the same day. */
export function wordOf(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const dayNumber = Date.UTC(year, month - 1, date) / (24 * 60 * 60 * 1000);
  return ANSWERS[(dayNumber * STEP) % ANSWERS.length];
}
