import { expect, test } from '@jest/globals';
import { talkingStyle } from '../constants/theme';
import { Block, drag, NEWEST, placeMessages, Scroll, settle, Space } from '../utils/floating_words';

// Lists of messages start with the newest
const message = (you: boolean, height = 94, right = 200, fontSize = 41): Block => ({ key: '', you, height, right, fontSize });
const phone: Space = { screenWidth: 390, top: 104, bottom: 566, lift: 0, waiting: false };
const chat = [message(false, 60), message(true, 141), message(false, 280, 320, 29), message(true, 47), message(false)];

const ends = (blocks: Block[], scroll: Scroll, space = phone) => (
  placeMessages(blocks, space, scroll).map(({ top, scale }, age) => top + blocks[age].height * scale)
);

// Moves a finger, a little at a time as on a phone, and lets go
function pull(blocks: Block[], from: Scroll, distance: number, space = phone, onMove = (_: Scroll) => {}) {
  let now = from;
  for (let moved = 0; moved < Math.abs(distance); moved += 5) {
    now = drag(now, 5 * Math.sign(distance), blocks, space);
    onMove(now);
  }
  return settle(now, from, blocks, space);
}

// Given a conversation with short and long messages
// When it is shown, also while someone is about to speak, and while you scroll
// Then no message is on top of another
test.each([false, true])('messages never overlap (waiting: %s)', (waiting) => {
  const space = { ...phone, waiting };
  for (let age = -0.15; age < 4.2; age += 0.05) {
    const places = placeMessages(chat, space, { age, inside: 0 });
    const end = ends(chat, { age, inside: 0 }, space);
    for (let i = 1; i < chat.length; i++) expect(places[i - 1].top - end[i]).toBeGreaterThanOrEqual(28 - 0.001);
  }
});

// Given messages from both
// When they get older and smaller
// Then RoD's still start on the left, and yours still end on the right
test('RoD is on the left and you are on the right', () => {
  const blocks = [message(true, 94, 180), message(false), message(true, 94, 250)];

  const [newest, rod, older] = placeMessages(blocks, phone, NEWEST);

  expect(rod.left).toBe(30);
  expect(older.left + 250 * older.scale).toBeCloseTo(390 - 28);
  expect(newest.left + 180 * newest.scale).toBeCloseTo(390 - 28);
});

// Given a long conversation
// When a message gets old
// Then it shrinks, but it can always be read
test.each([41, 34, 29, 24])('text of size %s never gets smaller than 16.4', (fontSize) => {
  const places = placeMessages(Array.from({ length: 8 }, () => message(false, 94, 200, fontSize)), phone, NEWEST);

  const sizes = places.map(({ scale }) => scale * fontSize);
  expect(sizes[0]).toBe(fontSize);
  expect(sizes[7]).toBeCloseTo(16.4);
  expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
});

// Given a conversation
// When you scroll to an older message
// Then that one is big and stands where the newest normally does, and both sides of it are smaller
test.each([0, 1, 2, 3, 4])('the message you scroll to is the big one (age %s)', (age) => {
  const places = placeMessages(chat, phone, { age, inside: 0 });

  expect(ends(chat, { age, inside: 0 })[age]).toBeCloseTo(566);
  expect(places[age].scale).toBe(1);
  if (age > 0) expect(places[age - 1].scale).toBeCloseTo(0.74);
  if (age < 4) expect(places[age + 1].scale).toBeCloseTo(0.74);
});

// Given the newest message
// When you pull the words down and let go
// Then you stop at the nearest message, and a short pull is enough. You never go past the oldest
test('letting go stops at a message', () => {
  expect(pull(chat, NEWEST, 10)).toEqual(NEWEST);
  expect(pull(chat, NEWEST, 40)).toEqual({ age: 1, inside: 0 });
  expect(pull(chat, { age: 1, inside: 0 }, -60)).toEqual(NEWEST);
  expect(pull(chat, NEWEST, 3000)).toEqual({ age: 4, inside: 0 });
  expect(pull(chat, { age: 4, inside: 0 }, -3000)).toEqual(NEWEST);
});

// Given a very quick finger
// When it passes several messages between two pictures on the screen
// Then you get as far as with a slow finger
test('a quick finger gets as far as a slow one', () => {
  let slow = NEWEST;
  for (let i = 0; i < 400; i++) slow = drag(slow, 1, chat, phone);
  const quick = drag(NEWEST, 400, chat, phone);

  expect(slow.age).toBeGreaterThan(2);
  expect(Math.abs(quick.age - slow.age)).toBeLessThan(0.5);
});

// Given a message that is taller than the screen, between two short ones
// When you scroll through it, both ways
// Then you can stop anywhere in it, from the first line to the last, and the words never jump
test('a tall message can be read from start to end', () => {
  const tall = message(true, 1000, 270, 24);
  const blocks = [message(false, 60), tall, message(false, 60)];
  const top = (scroll: Scroll) => placeMessages(blocks, phone, scroll)[1].top;

  const end = pull(blocks, NEWEST, 60);
  expect(end).toEqual({ age: 1, inside: 0 }); // Its last line is where a message normally ends

  const middle = pull(blocks, end, 200);
  expect(middle).toEqual({ age: 1, inside: 200 }); // It stays where you let go
  expect(top(middle) - top(end)).toBeCloseTo(200); // And it followed the finger

  const start = pull(blocks, end, 540);
  expect(top(start)).toBeCloseTo(104);

  // From the older message you come to its first line, not to its last
  const oldest = { age: 2, inside: 0 };
  expect(top(pull(blocks, oldest, -60))).toBeCloseTo(104);

  // All the way through, up and down
  for (const [from, distance] of [[NEWEST, 2000], [oldest, -2000]] as const) {
    let before = ends(blocks, from)[1];
    pull(blocks, from, distance, phone, (now) => {
      const after = ends(blocks, now)[1];
      expect(Math.abs(after - before)).toBeLessThan(20);
      before = after;
    });
  }
});

// Given a long translation under the newest message, which pushes it up
// When you scroll to an older message
// Then that one stands in the normal place
test('only the newest message makes room for its translation', () => {
  const space = { ...phone, lift: 50 };

  expect(ends(chat, NEWEST, space)[0]).toBeCloseTo(516);
  expect(ends(chat, { age: 1, inside: 0 }, space)[1]).toBeCloseTo(566);
});

// Given you have scrolled back
// When somebody is about to speak
// Then the newest messages are shown again
test('speaking takes you back to the newest message', () => {
  const space = { ...phone, waiting: true };

  expect(placeMessages(chat, space, { age: 3, inside: 0 })).toEqual(placeMessages(chat, space, NEWEST));
});

// Given messages of different lengths
// When they are shown
// Then the longer ones have smaller text
test.each([[70, 41], [71, 34], [140, 34], [141, 29], [260, 29], [261, 24]])('%s letters are shown in size %s', (letters, size) => {
  expect(talkingStyle('a'.repeat(letters)).fontSize).toBe(size);
});
