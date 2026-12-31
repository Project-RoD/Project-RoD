import { expect, test } from '@jest/globals';
import { compare, Correction, placeWords, STAR, Word } from '../utils/corrections';

const find = (said: string, right: string) => compare({ said, right, reason: 'Because.' });

/** The sentence as you see it, with [ ] around the coloured words */
const look = (words: Word[], version: 'said' | 'right') => (
  words.map((word) => (word.isMistake ? `[${word[version]}]` : word[version])).join(' ')
);
const before = (correction: Correction | null) => look(correction!.said, 'said');
const after = (correction: Correction | null) => look(correction!.right, 'right');

// Given one of the four kinds of mistakes
// When the sentence is compared with the right one
// Then only the words with the mistake are marked, and a star shows where a word is missing
test.each([
  ['wrong order', 'I går jeg var på butikken.', 'I går var jeg på butikken.',
    'I går [jeg] [var] på butikken.', 'I går [var] [jeg] på butikken.'],
  ['wrong word', 'Vi har kjøpt en ny hus.', 'Vi har kjøpt et nytt hus.',
    'Vi har kjøpt [en] [ny] hus.', 'Vi har kjøpt [et] [nytt] hus.'],
  ['missing word', 'Jeg skal butikken.', 'Jeg skal til butikken.',
    `Jeg skal [${STAR}] butikken.`, 'Jeg skal [til] butikken.'],
  ['extra word', 'Jeg må å jobbe i morgen.', 'Jeg må jobbe i morgen.',
    'Jeg må [å] jobbe i morgen.', 'Jeg må jobbe i morgen.'],
])('%s', (_kind, said, right, marked, corrected) => {
  const correction = find(said, right);

  expect(before(correction)).toBe(marked);
  expect(after(correction)).toBe(corrected);
  expect(correction).toMatchObject({ isWhole: false, reason: 'Because.' });
});

// Given words in the wrong order
// When they are compared
// Then it's the same word in both versions, so it can move instead of fading
test('a word that only moved is the same word in both versions', () => {
  const { said, right } = find('I går jeg var på butikken.', 'I går var jeg på butikken.')!;

  expect(right).toEqual([said[0], said[1], said[3], said[2], said[4], said[5]]);
  expect(said.every((word) => right.includes(word))).toBe(true);
});

// Given two words that moved a long way
// When the sentence is compared
// Then only those are marked, and not everything they passed. Capital letters follow along
test('only what moved is marked, not all the words it passed', () => {
  const correction = find('Jeg var på butikken i går', 'I går var jeg på butikken.');

  expect(before(correction)).toBe('[Jeg] var på butikken [i] [går]');
  expect(after(correction)).toBe('[I] [går] var [jeg] på butikken.');
});

// Given several mistakes in one sentence
// When it is compared
// Then each of them is marked
test('a sentence can have several mistakes', () => {
  const correction = find('Spiste en eple hjemme hos deg i dag', 'Jeg spiste et eple hjemme hos deg i dag');

  expect(before(correction)).toBe(`[${STAR}] Spiste [en] eple hjemme hos deg i dag`);
  expect(after(correction)).toBe('[Jeg] spiste [et] eple hjemme hos deg i dag');
});

// Given a sentence where more than half of the words change, or one in English
// When it is compared
// Then what you wrote isn't coloured, and only gets a star at the end
test.each([
  ['Jeg har lyst på å spise ute i kveld med deg kanskje?', 'Kanskje vi kan spise ute sammen i kveld?'],
  ['I want to order a coffee, please.', 'Jeg vil gjerne bestille en kaffe.'],
])('almost the whole sentence is different: %s', (said, right) => {
  const correction = find(said, right);

  expect(correction!.isWhole).toBe(true);
  expect(before(correction)).toBe(`${said} [${STAR}]`);
  expect(correction!.right.map((word) => word.right).join(' ')).toBe(right);
  expect(correction!.right.every((word) => word.isMistake)).toBe(true);
});

// Given exactly half of the words change
// When it is compared
// Then the words are coloured as usual, because it has to be more than half
test('half of the words is not almost the whole sentence', () => {
  expect(find('Takk mye', 'Takk skal')!.isWhole).toBe(false);
  expect(find('Jeg ikke vet', 'Jeg vet ikke')!.isWhole).toBe(false);
});

// Given a correction where only capital letters or punctuation differ
// When it is compared
// Then there is nothing to show
test.each([
  ['jeg heter kari', 'Jeg heter Kari.'], ['Hei jeg heter Kari', 'Hei, jeg heter Kari!'],
  ['Ja - det er fint', 'Ja, det er fint.'], ['Så fint 😊', 'Så fint!'],
])('nothing to show for %s', (said, right) => {
  expect(find(said, right)).toBeNull();
});

const word = (width: number) => ({ width, height: 25, space: 5 });

// Given words that don't fit on one line
// When they are placed
// Then they go on to the next line, and the message is as wide as it can be
test('words wrap like ordinary text', () => {
  expect(placeWords([word(40), word(40)], 100)).toEqual({
    width: 85, right: 85, height: 25, places: [{ left: 0, top: 0 }, { left: 45, top: 0 }],
  });
  expect(placeWords([word(40), word(40), word(20)], 100)).toEqual({
    width: 100, right: 85, height: 50, places: [{ left: 0, top: 0 }, { left: 45, top: 0 }, { left: 0, top: 25 }],
  });
});

// Given a line that is full
// When a star comes after the last word
// Then it stays next to that word, and the message gets a little wider
test('a star is never alone on a line', () => {
  const star = { width: 14, height: 25, space: 6, hangs: true };

  expect(placeWords([word(98), star], 100)).toEqual({
    width: 118, right: 118, height: 25, places: [{ left: 0, top: 0 }, { left: 104, top: 0 }],
  });
});
