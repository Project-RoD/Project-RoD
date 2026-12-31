import { expect, test } from '@jest/globals';
import { colors, talkingStyle } from '../constants/theme';
import {
  Block, follow, fromLine, GLIDE, glideFrom, messageAt, NEWEST, placeMessages, Scroll, Space, toLine,
} from '../utils/floating_words';

// Lists of messages start with the newest
const message = (you: boolean, height = 94, right = 200, fontSize = 41): Block => ({ key: '', you, height, right, fontSize });
const phone: Space = { screenWidth: 390, top: 104, bottom: 566, lift: 0, raise: 0, waiting: false };
const chat = [message(false, 60), message(true, 141), message(false, 280, 320, 29), message(true, 47), message(false)];

const ends = (blocks: Block[], scroll: Scroll, space = phone) => (
  placeMessages(blocks, space, scroll).map(({ top, scale }, age) => top + blocks[age].height * scale)
);

// Moves a finger, a little at a time as on a phone, and lets go. speed: how fast it was when it let go
function pull(blocks: Block[], from: Scroll, distance: number, speed = 0, onMove = (_: Scroll) => {}) {
  let line = toLine(from, blocks, phone);
  for (let moved = 0; moved < Math.abs(distance); moved += 5) {
    line = follow(line, 5 * Math.sign(distance), blocks, phone);
    onMove(fromLine(line, blocks, phone));
  }
  return fromLine(glideFrom(line, { speed, moved: distance }, blocks, phone).target, blocks, phone);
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

// Given someone who keeps pulling after the last message, at either end
// When they pull the other way
// Then the words follow at once
test.each([1, -1])('pulling too far is not stored up (%s)', (way) => {
  const tooFar = follow(0, way * 5000, chat, phone);
  const back = follow(tooFar, way * -60, chat, phone);

  expect(Math.abs(fromLine(back, chat, phone).age - fromLine(tooFar, chat, phone).age)).toBeGreaterThan(0.3);
});

// Given a long conversation
// When you let go with some speed
// Then the words glide on a few messages, further the faster you swipe, and never past the ends
test('a swipe glides on', () => {
  const long = Array.from({ length: 30 }, (_, i) => message(i % 2 === 0));
  const swipe = (speed: number) => pull(long, { age: 10, inside: 0 }, 50 * Math.sign(speed), speed).age;

  const glides = [400, 1000, 2000, 4000].map(swipe);
  expect(glides).toEqual([...new Set(glides)].sort((a, b) => a - b));
  expect(glides[0]).toBeGreaterThanOrEqual(11);
  expect(glides[1]).toBeGreaterThanOrEqual(12);
  expect(glides[3]).toBeLessThanOrEqual(20);
  expect(swipe(-1000)).toBeLessThanOrEqual(8);
  expect([swipe(20_000), swipe(-20_000)]).toEqual([29, 0]);
});

// Given a swipe that ends at a message, or at the end of the conversation
// When the words slow down
// Then they start with the speed of the finger, never bounce more than a little, and are still within 1.5 seconds
test.each([
  ['in the middle', 1500, 5], ['past the newest', -3000, 1], ['past the oldest', 3000, 28], ['slow', 30, 5],
])('the glide is soft (%s)', (_name, speed, age) => {
  const long = Array.from({ length: 30 }, (_, i) => message(i % 2 === 0));
  const start = toLine({ age, inside: 0 }, long, phone) + 25;
  const glide = glideFrom(start, { speed, moved: 25 * Math.sign(speed) }, long, phone);
  if (_name === 'in the middle') expect(glide.speed).toBe(speed);

  let [at, velocity, furthest] = [start, glide.speed, 0];
  for (let ms = 0; ms < 1500; ms++) {
    velocity += ((glide.target - at) * GLIDE.stiffness - velocity * GLIDE.damping) / 1000;
    at += velocity / 1000;
    furthest = Math.max(furthest, (at - glide.target) * Math.sign(speed));
  }
  expect(furthest).toBeLessThan(20);
  expect(Math.abs(at - glide.target)).toBeLessThan(6);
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
  expect(top(pull(blocks, oldest, -100))).toBeCloseTo(104);

  // All the way through, up and down
  for (const [from, distance] of [[NEWEST, 2000], [oldest, -2000]] as const) {
    let before = ends(blocks, from)[1];
    pull(blocks, from, distance, 0, (now) => {
      const after = ends(blocks, now)[1];
      expect(Math.abs(after - before)).toBeLessThan(20);
      before = after;
    });
  }
});

// Given a message that is taller than the screen
// When you swipe inside it
// Then it glides on and stops where it stops, without jumping to another message
test('a swipe also glides inside a tall message', () => {
  const blocks = [message(false, 60), message(true, 1500, 270, 24), message(false, 60)];

  const { age, inside } = pull(blocks, { age: 1, inside: 200 }, 100, 900);

  expect(age).toBe(1);
  expect(inside).toBeGreaterThan(400);
  expect(inside).toBeLessThan(700);
});

// Given a place in the conversation
// When it is turned into a place on the line and back
// Then it is the same place
test('the line knows where you are', () => {
  const blocks = [message(false, 700), message(true), message(false, 900), message(true, 60)];
  for (const place of [NEWEST, { age: 0, inside: 100 }, { age: 1, inside: 0 }, { age: 2, inside: 300 }, { age: 3, inside: 0 }]) {
    const back = fromLine(toLine(place, blocks, phone), blocks, phone);
    expect(back.age).toBeCloseTo(place.age);
    expect(back.inside).toBeCloseTo(place.inside);
  }
  expect(fromLine(toLine({ age: 1.4, inside: 0 }, blocks, phone), blocks, phone).age).toBeCloseTo(1.4);
});

// Given messages from both
// When they get dimmer
// Then they have the colours from the drawing
test('see-through words have the right colours on the dark sky', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const sky = rgb(colors.backgroundMiddle);
  const seen = ({ words, light }: { words: string[]; light: number[] }) => light.map((part, i) => (
    rgb(words[Math.min(i, words.length - 1)]).map((color, n) => color * part + sky[n] * (1 - part))
  ));
  const drawn = {
    talkRod: ['#FFFFFF', '#C6C9D1', '#A0A5AF', '#858A95'],
    talkYou: ['#D9E7FF', '#AAB5C8', '#8B94A3', '#747C89'],
  };

  for (const who of ['talkRod', 'talkYou'] as const) {
    seen(colors[who]).forEach((color, i) => color.forEach((value, n) => {
      expect(Math.abs(value - rgb(drawn[who][i])[n])).toBeLessThan(3);
    }));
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

// Given a message with a long reason under it
// When it makes room for the reason
// Then it stands higher, also when it isn't the newest
test('a message moves up to make room for a long reason', () => {
  expect(ends(chat, { age: 1, inside: 0 }, { ...phone, raise: 40 })[1]).toBeCloseTo(526);
});

// Given a conversation on the screen
// When you tap a message, or just beside it
// Then it is that one. Tapping the empty sky is no message
test('a tap finds the message under your finger', () => {
  const said = chat.map((one, age) => ({ ...one, key: `message-${age}` }));
  const placed = placeMessages(said, phone, NEWEST);
  const places = Object.fromEntries(said.map(({ key }, age) => [key, placed[age]]));
  const { left, top, scale } = placed[1];

  expect(messageAt(left + 5, top + 5, said, places)).toBe(1);
  expect(messageAt(left - 6, top + 5, said, places)).toBe(1);
  expect(messageAt(left + said[1].right * scale + 20, top + 5, said, places)).toBe(-1);
  expect(messageAt(195, 700, said, places)).toBe(-1);
});
