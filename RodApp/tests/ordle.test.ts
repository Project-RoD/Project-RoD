import { expect, test } from '@jest/globals';
import { ANSWERS, isWord } from '../constants/word_list';
import { checkGuess, dayOf, lettersTried, wordOf } from '../utils/ordle';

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

// Given the list of answers
// When a day goes by, and then as many days as there are words
// Then every day has its own word, and none comes back before all of them have been used
test('every word comes once before the first one comes back', () => {
  const days = ANSWERS.map((_, i) => dayOf(new Date(2026, 11, 31 + i)));

  expect(ANSWERS).toHaveLength(419);
  expect(new Set(days.map(wordOf)).size).toBe(419);
});

// Given two phones on the same date
// When one is just past midnight and the other just before the next one
// Then they have the same word, and it changes at midnight
test('the word changes at midnight on the phone', () => {
  const early = wordOf(dayOf(new Date(2026, 11, 31, 0, 0, 1)));

  expect(wordOf(dayOf(new Date(2026, 11, 31, 23, 59, 59)))).toBe(early);
  expect(wordOf(dayOf(new Date(2027, 0, 1, 0, 0, 1)))).not.toBe(early);
});

// Given words that were removed from the answers because they are odd or unpleasant
// When someone guesses them
// Then they still count as words, but the misspelled ones don't
test('odd words can be guessed but are never the answer', () => {
  expect(ANSWERS.every(isWord)).toBe(true);
  for (const word of ['KATTE', 'DREPE', 'KLOKK']) expect([isWord(word), ANSWERS.includes(word)]).toEqual([true, false]);
  for (const word of ['DÅRLI', 'GANGS']) expect([isWord(word), ANSWERS.includes(word)]).toEqual([false, false]);
});

// Given a letter that was in the wrong place, and later in the right one
// When the keyboard shows what you know
// Then it keeps the best one
test('the keyboard remembers the best result for each letter', () => {
  const known = lettersTried({ day: '', word: 'KVELD', guesses: ['SKOLE', 'KJOLE', 'SKOLE'], isCounted: false });

  expect(known).toEqual({ S: 'absent', K: 'correct', O: 'absent', L: 'correct', E: 'present', J: 'absent' });
});
