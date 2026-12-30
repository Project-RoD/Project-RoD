import { expect, test } from '@jest/globals';
import { DRAWN, moveCloser, placeStars, tiltFromGravity } from '../utils/sky';

// Gravity as the phone's sensor gives it, for a phone tipped up from the table and then to the right
function gravity(up: number, right = 0) {
  const u = (up * Math.PI) / 180, r = (right * Math.PI) / 180;
  return { x: 9.8 * Math.sin(r), y: -9.8 * Math.cos(r) * Math.sin(u), z: -9.8 * Math.cos(r) * Math.cos(u) };
}

// Given a phone held the way most people hold it, tipped up 45 degrees
// When the sky looks at the tilt
// Then it stays in the middle
test('the sky is in the middle when you hold the phone normally', () => {
  const tilt = tiltFromGravity(gravity(45));

  expect(tilt.x).toBeCloseTo(0);
  expect(tilt.y).toBeCloseTo(0);
});

// Given a phone in your hand
// When you tip it to one side
// Then the sky moves to that side, but never further than its limit
test('the sky follows the phone, up to a limit', () => {
  expect(tiltFromGravity(gravity(45, 10)).x).toBeCloseTo(0.4);
  expect(tiltFromGravity(gravity(45, -10)).x).toBeCloseTo(-0.4);
  expect(tiltFromGravity(gravity(45, 80)).x).toBe(1);
  expect(tiltFromGravity(gravity(90)).y).toBe(1);
});

// Given a phone without a motion sensor
// When the sky asks for the tilt
// Then it stays in the middle
test('a phone without a sensor gets a sky in the middle', () => {
  expect(tiltFromGravity({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 0 });
});

// Given one phone that shows 60 frames a second, and one that shows 120
// When the sky moves for one second
// Then it has moved equally far on both
test('the sky moves just as fast on every phone', () => {
  const afterOneSecond = (frames: number) => {
    let place = 0;
    for (let i = 0; i < frames; i++) place = moveCloser(place, 1, 1000 / frames);
    return place;
  };

  expect(afterOneSecond(120)).toBeCloseTo(afterOneSecond(60));
});

// Given a screen with text at the bottom, on phones of different sizes
// When the stars are placed
// Then no bright star is behind the text, and the faint ones are still there
test.each([DRAWN, { width: 360, height: 640 }, { width: 412, height: 915 }])('no bright stars behind text on %o', (screen) => {
  const textTop = screen.height - 324;
  const bright = [...placeStars('middle', screen, 1, 324), ...placeStars('near', screen, 1, 324)];

  expect(bright.length).toBeGreaterThan(0);
  expect(bright.filter((star) => star.top >= textTop)).toEqual([]);
  expect(placeStars('far', screen, 1, 324)).toHaveLength(230);
});
