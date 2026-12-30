import { expect, test } from '@jest/globals';
import { talkingStyle } from '../constants/theme';
import { Block, placeMessages } from '../utils/floating_words';

const message = (you: boolean, height = 94, right = 200, fontSize = 41): Block => ({ you, height, right, fontSize });
const phone = { screenWidth: 390, bottom: 566, waiting: false };

// Given a conversation with short and long messages
// When it is shown, also while someone is about to speak
// Then no message is on top of another, and the newest ends where it was drawn
test.each([false, true])('messages never overlap (waiting: %s)', (waiting) => {
  const blocks = [message(false), message(true, 47), message(false, 280, 320, 29), message(true, 141), message(false, 60)];

  const places = placeMessages(blocks, { ...phone, waiting });

  const end = (i: number) => places[i].top + blocks[i].height * places[i].scale;
  expect(end(4)).toBeCloseTo(566);
  for (let i = 1; i < blocks.length; i++) expect(places[i].top - end(i - 1)).toBeGreaterThanOrEqual(28 - 0.001);
});

// Given messages from both
// When they get older and smaller
// Then RoD's still start on the left, and yours still end on the right
test('RoD is on the left and you are on the right', () => {
  const blocks = [message(true, 94, 250), message(false), message(true, 94, 180)];

  const [older, rod, newest] = placeMessages(blocks, phone);

  expect(rod.left).toBe(30);
  expect(older.left + 250 * older.scale).toBeCloseTo(390 - 28);
  expect(newest.left + 180 * newest.scale).toBeCloseTo(390 - 28);
});

// Given a long conversation
// When a message gets old
// Then it shrinks, but it can always be read
test.each([41, 34, 29, 24])('text of size %s never gets smaller than 16.4', (fontSize) => {
  const places = placeMessages(Array.from({ length: 8 }, () => message(false, 94, 200, fontSize)), phone);

  const sizes = places.map(({ scale }) => scale * fontSize);
  expect(sizes[7]).toBe(fontSize);
  expect(sizes[0]).toBeCloseTo(16.4);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
});

// Given messages of different lengths
// When they are shown
// Then the longer ones have smaller text
test.each([[70, 41], [71, 34], [140, 34], [141, 29], [260, 29], [261, 24]])('%s letters are shown in size %s', (letters, size) => {
  expect(talkingStyle('a'.repeat(letters)).fontSize).toBe(size);
});
