// Where each message stands in Snakk, and how you scroll between them. The numbers come from the drawing, which is
// 390 x 844. A message's age is 0 for the newest, 1 for the one before, and so on. Lists of messages start with the newest.
// 'worklet' means that it can also run where the animations run, so the words follow your finger even if the app is busy.

const SCALES = [1, 0.74, 0.58, 0.47, 0.4]; // From the big message and outwards
const DEPTHS = [16, 9, 6, 4]; // How far a message moves when the phone is tilted
const SMALLEST_TEXT = 16.4;
const GAP = 28;
const MORE_GAP = 10; // Extra above and below the big message

const EDGE = { rod: 30, you: 28 };
/** The widest a message can be, before it is made smaller. */
export const maxWidth = (you: boolean, screenWidth: number) => screenWidth - (you ? 118 : 60);

/** A message before it is made smaller. right: where its longest line ends */
export type Block = { key: string; you: boolean; fontSize: number; height: number; right: number };
export type Place = { left: number; top: number; scale: number; depth: number };

export type Space = {
  screenWidth: number;
  /** The big message ends at "bottom", and there is room for it up to "top" */
  top: number;
  bottom: number;
  /** How much higher the newest message stands, to make room for its translation */
  lift: number;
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
    const scale = scaleOf(blocks[age], distance(age, big, space));
    ends.push(end);
    places.push({
      left: you ? space.screenWidth - EDGE.you - right * scale : EDGE.rod,
      top: end - height * scale,
      scale,
      depth: step(DEPTHS, age + (space.waiting ? 1 : 0)),
    });
    end -= height * scale + gapAbove(age, big, space);
  }
  const lift = space.lift * (1 - Math.min(1, Math.max(0, big)));
  const move = space.bottom - lift + inside - between(ends, big);
  return places.map((place) => ({ ...place, top: place.top + move }));
}

const GIVE = 0.15; // You can pull a little past the first and the last message
const GIVE_LENGTH = 110;
const SHORTEST = 40;

/** Moves the words with your finger. down: how far the finger moved since last time */
export function drag(scroll: Scroll, down: number, blocks: Block[], space: Space): Scroll {
  'worklet';
  const last = blocks.length - 1;
  let { age, inside } = scroll;
  let left = down;
  // A quick finger can pass several messages at once
  for (let i = 0; i < 20 && Math.abs(left) > 0.01; i++) {
    if (Number.isInteger(age)) {
      // First to the end of this message, if it is taller than the space
      const next = Math.min(hidden(age, blocks, space), Math.max(0, inside + left));
      left -= next - inside;
      inside = next;
      if (Math.abs(left) <= 0.01) break;
    }
    // Then on to the next one
    const newer = left > 0 ? Math.floor(age) : Math.ceil(age) - 1;
    const isBetween = newer >= 0 && newer < last;
    const length = isBetween
      ? Math.max(
        SHORTEST,
        blocks[newer].height * scaleOf(blocks[newer], age - newer) + gapAbove(newer, age, space) - hidden(newer, blocks, space),
      )
      : GIVE_LENGTH;
    const next = Math.min(newer + 1, last + GIVE, Math.max(newer, -GIVE, age + left / length));
    if (next === age) break; // You can't pull any further
    left -= (next - age) * length;
    age = next;
    // You leave a tall message at its first line, and come to the next one at its last line
    inside = newer < 0 ? 0 : hidden(newer, blocks, space) * (isBetween ? 1 - (age - newer) : 1);
  }
  return { age, inside };
}

/** Where the words stop when you let go: at the nearest message. from: where they were before you moved them */
export function settle(scroll: Scroll, from: Scroll, blocks: Block[], space: Space): Scroll {
  'worklet';
  if (Number.isInteger(scroll.age)) return scroll;
  const direction = Math.sign(scroll.age - from.age);
  const age = Math.min(blocks.length - 1, Math.max(0, Math.round(scroll.age + direction * 0.28))); // A short pull is enough
  // Going back to a tall message from an older one, you see the start of it
  return { age, inside: age < scroll.age ? hidden(age, blocks, space) : 0 };
}

/** Split the same way as in the backend, which tells when each word is spoken. */
export const toWords = (text: string) => text.trim().split(/\s+/);
