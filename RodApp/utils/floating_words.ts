// Where each message stands in Snakk. The numbers come from the drawing, which is 390 x 844.

const SCALES = [1, 0.74, 0.58, 0.47, 0.4]; // From the newest message to the oldest
const DEPTHS = [16, 9, 6, 4]; // How far a message moves when the phone is tilted
const SMALLEST_TEXT = 16.4;
const GAP = 28;
const GAP_ABOVE_NEWEST = 38;

const EDGE = { rod: 30, you: 28 };
/** The widest a message can be, before it is made smaller. */
export const maxWidth = (you: boolean, screenWidth: number) => screenWidth - (you ? 118 : 60);

/** A message before it is made smaller. right: where its longest line ends */
export type Block = { you: boolean; fontSize: number; height: number; right: number };
export type Place = { left: number; top: number; scale: number; depth: number };

type Space = {
  screenWidth: number;
  /** Where the newest message ends */
  bottom: number;
  /** While someone is about to say something, every message is already one step older */
  waiting: boolean;
};

/** Stacks the messages upwards from the bottom, so they never overlap. blocks: the oldest first */
export function placeMessages(blocks: Block[], { screenWidth, bottom, waiting }: Space): Place[] {
  const places: Place[] = [];
  let end = bottom;
  for (let i = blocks.length - 1; i >= 0; i--) {
    const { you, fontSize, height, right } = blocks[i];
    const age = blocks.length - 1 - i + (waiting ? 1 : 0);
    const scale = Math.min(1, Math.max(SMALLEST_TEXT / fontSize, step(SCALES, age)));
    const top = end - height * scale;
    places[i] = {
      left: you ? screenWidth - EDGE.you - right * scale : EDGE.rod,
      top,
      scale,
      depth: step(DEPTHS, age),
    };
    end = top - (age === 0 ? GAP_ABOVE_NEWEST : GAP);
  }
  return places;
}

/** Split the same way as in the backend, which tells when each word is spoken. */
export const toWords = (text: string) => text.trim().split(/\s+/);

/** The value for a message of this age. The last one is for all older messages too. */
export function step<T>(list: T[], age: number): T {
  return list[Math.min(age, list.length - 1)];
}
