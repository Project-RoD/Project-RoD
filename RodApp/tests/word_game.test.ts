import { expect, test } from '@jest/globals';
import { checkGuess } from '../utils/word_game';

// Shows the result like the game does: 🟩 right place, 🟨 wrong place, ⬛ not in the word
const colours = (guess: string, solution: string) =>
  checkGuess(guess, solution).map((r) => ({ correct: '🟩', present: '🟨', absent: '⬛' })[r]).join('');

// Given the word is BILEN
// When the player guesses it
// Then every letter is green
test('the right word is all green', () => {
  expect(colours('BILEN', 'BILEN')).toBe('🟩🟩🟩🟩🟩');
});

// Given a word with some of the guessed letters
// When they are in the wrong place, or not in the word
// Then they are yellow or grey
test('letters in the wrong place are yellow, others are grey', () => {
  expect(colours('LANGE', 'BILEN')).toBe('🟨⬛🟨⬛🟨');
});

// Given a word with one E and one L, and a guess with two of each
// When one of each is in the right place
// Then the extra ones are grey, not yellow
test('an extra letter is grey when the right one is found', () => {
  expect(colours('ELLER', 'BILEN')).toBe('⬛⬛🟩🟩⬛');
});

// Given a word with one S, and a guess with two
// When both are in the wrong place
// Then only the first one is yellow
test('only as many yellow letters as the word has', () => {
  expect(colours('SKATT', 'VASKE')).toBe('🟨🟨🟨⬛⬛');
  expect(colours('OSSOX', 'NORSK')).toBe('🟨🟨⬛⬛⬛');
});

// Given a word with two E's
// When the player guesses two E's, one in the right place
// Then one is green and the other is yellow
test('a letter that is in the word twice can be coloured twice', () => {
  expect(colours('EPLET', 'DENNE')).toBe('🟨⬛⬛🟨⬛');
  expect(colours('ENKLE', 'DENNE')).toBe('🟨🟨⬛⬛🟩');
});

// Given a word with Norwegian letters
// When the player guesses them
// Then they work like any other letter
test('æ, ø and å work too', () => {
  expect(colours('ÅRSAK', 'ØRRET')).toBe('⬛🟩⬛⬛⬛');
  expect(colours('BØLGE', 'ØNSKE')).toBe('⬛🟨⬛⬛🟩');
});
