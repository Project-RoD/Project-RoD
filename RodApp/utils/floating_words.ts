import { colors } from '../constants/theme';

// Where each message stands in Snakk, and how you scroll between them. The numbers come from the drawing, which is
// 390 x 844. A message's age is 0 for the newest, 1 for the one before, and so on. Lists of messages start with the newest.
// 'worklet' means that it can also run where the animations run, so the words follow your finger even if the app is busy.

const SCALES = [1, 0.74, 0.58, 0.47, 0.4]; // From the big message and outwards
const LIGHTS = { rod: colors.talkRod.light, you: colors.talkYou.light };
const DEPTHS = [16, 9, 6, 4]; // How far a message moves when the phone is tilted
const SMALLEST_TEXT = 16.4;
const GAP = 28;
const MORE_GAP = 10; // Extra above and below the big message

const EDGE = { rod: 30, you: 28 };
/** The widest a message can be, before it is made smaller. */
export const maxWidth = (you: boolean, screenWidth: number) => screenWidth - (you ? 118 : 60);

/** A message before it is made smaller. right: where its longest line ends */
export type Block = { key: string; you: boolean; fontSize: number; height: number; right: number };
/** light: from 1 for the big message, and down to about a half */
export type Place = { left: number; top: number; scale: number; depth: number; light: number };

export type Space = {
  screenWidth: number;
  /** The big message ends at "bottom", and there is room for it up to "top" */
  top: number;
  bottom: number;
  /** How much higher the newest message stands, to make room for its translation */
  lift: number;
  /** How much higher the big message stands, to make room for a long reason under it */
  raise: number;
  /** While someone is about to say something, every message is already one step older */
  waiting: boolean;
};

export type Scroll = {
  /** The age of the big message. 1.5 is halfway between two */
  age: number;
  /** How far you have scrolled up in a message that is taller than the space */
  inside: number;
};
export const NEWEST: Scroll = { age: 0, inside: 0 };

// The small parts come first, because a worklet can only use what stands above it

/** The number at a place in the list. 1.5 gives the one halfway between number 1 and 2 */
function between(list: number[], at: number) {
  'worklet';
  const place = Math.min(list.length - 1, Math.max(0, at));
  const before = list[Math.floor(place)];
  return before + (list[Math.ceil(place)] - before) * (place - Math.floor(place));
}

/** The value for a message this far away. The last one is for all the messages further away too. */
export function step<T>(list: T[], far: number): T {
  'worklet';
  return list[Math.min(far, list.length - 1)];
}

function distance(age: number, big: number, { waiting }: Space) {
  'worklet';
  return Math.abs(age + (waiting ? 1 : 0) - big);
}

function scaleOf({ fontSize }: Block, far: number) {
  'worklet';
  return Math.min(1, Math.max(SMALLEST_TEXT / fontSize, between(SCALES, far)));
}

function gapAbove(age: number, big: number, space: Space) {
  'worklet';
  const nearest = Math.min(distance(age, big, space), distance(age + 1, big, space));
  return GAP + MORE_GAP * Math.max(0, 1 - nearest);
}

/** How much of a message there isn't room for, when it is the big one. */
function hidden(age: number, blocks: Block[], { top, bottom, lift }: Space) {
  'worklet';
  return Math.max(0, blocks[age].height - (bottom - (age === 0 ? lift : 0) - top));
}

/** Stacks the messages upwards, so they never overlap. The one you have scrolled to is the biggest. */
export function placeMessages(blocks: Block[], space: Space, scroll: Scroll): Place[] {
  'worklet';
  const { age: big, inside } = space.waiting ? NEWEST : scroll;
  const places: Place[] = [];
  const ends: number[] = [];
  let end = 0;
  for (let age = 0; age < blocks.length; age++) {
    const { you, height, right } = blocks[age];
    const far = distance(age, big, space);
    const scale = scaleOf(blocks[age], far);
    ends.push(end);
    places.push({
      left: you ? space.screenWidth - EDGE.you - right * scale : EDGE.rod,
      top: end - height * scale,
      scale,
      depth: step(DEPTHS, age + (space.waiting ? 1 : 0)),
      light: between(you ? LIGHTS.you : LIGHTS.rod, far),
    });
    end -= height * scale + gapAbove(age, big, space);
  }
  const lift = space.lift * (1 - Math.min(1, Math.max(0, big)));
  const move = space.bottom - lift - space.raise + inside - between(ends, big);
  return places.map((place) => ({ ...place, top: place.top + move }));
}

const FINGER = 8; // You don't have to hit the words exactly

/** The age of the message at a place on the screen, or -1. */
export function messageAt(x: number, y: number, blocks: Block[], places: Record<string, Place>): number {
  'worklet';
  return blocks.findIndex(({ key, height, right }) => {
    const place = places[key];
    if (!place) return false;
    const { left, top, scale } = place;
    return x > left - FINGER && x < left + right * scale + FINGER && y > top - FINGER && y < top + height * scale + FINGER;
  });
}

// The whole conversation is also one long line, measured in how far a finger has to move. 0 is the newest message.
// That makes it easy to pull the words, and to let them glide on when you let go.

const GIVE = 0.15; // You can pull a little past the first and the last message
const GIVE_LENGTH = 110;
const SHORTEST = 40;
const ROUNDING = 0.01; // So you are exactly at a message, and not 0.0001 from it

/** How far your finger moves to get from this message to the one before it. */
function lengthToNext(age: number, blocks: Block[], space: Space) {
  'worklet';
  if (age === blocks.length - 1) return GIVE_LENGTH;
  const halfway = blocks[age].height * scaleOf(blocks[age], 0.5) + GAP + 0.75 * MORE_GAP;
  return Math.max(SHORTEST, halfway - hidden(age, blocks, space));
}

/** From the message you are at, to a place on the line. */
export function toLine({ age, inside }: Scroll, blocks: Block[], space: Space): number {
  'worklet';
  if (age <= 0) return age * GIVE_LENGTH + inside;
  const newer = Math.min(blocks.length - 1, Math.floor(age));
  let line = 0;
  for (let i = 0; i < newer; i++) line += hidden(i, blocks, space) + lengthToNext(i, blocks, space);
  return age === newer
    ? line + inside
    : line + hidden(newer, blocks, space) + (age - newer) * lengthToNext(newer, blocks, space);
}

/** From a place on the line, to the message you are at. */
export function fromLine(line: number, blocks: Block[], space: Space): Scroll {
  'worklet';
  if (line < 0) return { age: Math.max(-GIVE, line / GIVE_LENGTH), inside: 0 };
  const last = blocks.length - 1;
  let left = line;
  for (let age = 0; ; age++) {
    // First to the start of this message, if it is taller than the space
    const tall = hidden(age, blocks, space);
    if (left <= tall + ROUNDING) return { age, inside: Math.min(tall, Math.max(0, left)) };
    left -= tall;
    // Then on to the next one. You leave a tall message at its first line, and come to the next one at its last line
    const length = lengthToNext(age, blocks, space);
    if (age === last) return { age: last + Math.min(GIVE, left / length), inside: tall };
    if (left < length - ROUNDING) return { age: age + left / length, inside: tall * (1 - left / length) };
    left -= length;
  }
}

/** Moves the words with your finger. down: how far it moved since last time */
export function follow(line: number, down: number, blocks: Block[], space: Space): number {
  'worklet';
  const end = toLine({ age: blocks.length - 1, inside: 0 }, blocks, space) + hidden(blocks.length - 1, blocks, space);
  const give = GIVE * GIVE_LENGTH;
  return Math.min(end + give, Math.max(-give, line + down));
}

/** Where the words come to rest: at the nearest message. direction: 1 when you go to older messages, -1 to newer */
export function settle(scroll: Scroll, direction: number, blocks: Block[], space: Space): Scroll {
  'worklet';
  if (Number.isInteger(scroll.age)) return scroll;
  const age = Math.min(blocks.length - 1, Math.max(0, Math.round(scroll.age + direction * 0.28))); // A short pull is enough
  // Going back to a tall message from an older one, you see the start of it
  return { age, inside: age < scroll.age ? hidden(age, blocks, space) : 0 };
}

/** How quickly the words slow down after a swipe. A lower number lets them glide further */
const BRAKE = 5;
/** A spring that follows the speed of your finger, and stops softly without bouncing */
export const GLIDE = { mass: 1, stiffness: BRAKE * BRAKE, damping: 2 * BRAKE };

type LetGo = {
  /** How fast the finger moved, for each second */
  speed: number;
  /** How far it moved in all */
  moved: number;
};

/** Where to glide when you let go, and how fast to start. */
export function glideFrom(line: number, { speed, moved }: LetGo, blocks: Block[], space: Space) {
  'worklet';
  const direction = Math.sign(Math.abs(speed) > 50 ? speed : moved);
  const target = toLine(settle(fromLine(line + speed / BRAKE, blocks, space), direction, blocks, space), blocks, space);
  // At the first and last message there is nowhere to go, so a hard swipe only gives a little
  const fastest = BRAKE * (Math.abs(target - line) + Math.E * GIVE * GIVE_LENGTH);
  return { target, speed: Math.min(fastest, Math.max(-fastest, speed)) };
}

/** Split the same way as in the backend, which tells when each word is spoken. */
export const toWords = (text: string) => text.trim().split(/\s+/);
