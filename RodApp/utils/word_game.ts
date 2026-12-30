export type LetterResult = 'correct' | 'present' | 'absent';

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
