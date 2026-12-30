import drawnStars from '../constants/stars.json';

// The sky was drawn on a screen of 390 x 844. stars.json has every star: left, top, colour and brightness.
export const DRAWN = { width: 390, height: 844 };

type Layer = { size: number; move: number; stars: [number, number, string, number][] };
export const layers = drawnStars as unknown as { far: Layer; middle: Layer; near: Layer };

export type Star = { left: number; top: number; color: string };

/**
 * The stars of one layer, placed on this phone's screen.
 * clearBottom: how much of the bottom of the screen has text, where bright stars would look like dirt.
 */
export function placeStars(
  name: keyof typeof layers,
  screen: { width: number; height: number },
  brightness: number,
  clearBottom = 0,
): Star[] {
  const scale = Math.max(screen.width / DRAWN.width, screen.height / DRAWN.height);
  const lowest = clearBottom && name !== 'far' ? screen.height - clearBottom : Infinity;
  return layers[name].stars
    .map(([left, top, rgb, light]) => ({
      left: left * scale,
      top: top * scale,
      color: `rgba(${rgb},${(light * brightness).toFixed(3)})`,
    }))
    .filter((star) => star.top < lowest);
}

const DEGREES = 180 / Math.PI;

/** How far the phone is tilted, from -1 to 1 each way. Held up at 45 degrees is the middle. */
export function tiltFromGravity(gravity: { x: number; y: number; z: number }) {
  'worklet';
  const { x, y, z } = gravity;
  if (!x && !y && !z) return { x: 0, y: 0 }; // No sensor, or it hasn't answered yet
  const side = Math.atan2(x, Math.hypot(y, z)) * DEGREES;
  const up = Math.atan2(-y, -z) * DEGREES;
  return {
    x: Math.max(-1, Math.min(1, side / 25)),
    y: Math.max(-1, Math.min(1, (up - 45) / 25)),
  };
}

/** Moves softly towards the target, just as fast on a phone with 60 frames a second as on one with 120. */
export function moveCloser(from: number, target: number, ms: number) {
  'worklet';
  return from + (target - from) * (1 - Math.pow(0.95, (ms * 60) / 1000));
}
