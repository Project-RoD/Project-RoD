import { expect, test } from '@jest/globals';
import { DRAWN_MAP, fitMap, mapStars, NORTH_STAR } from '../utils/map_stars';

// The space above the text on different phones
const phones = [
  ['the drawing', DRAWN_MAP],
  ['a small, old phone', { width: 360, height: 340 }],
  ['an iPhone 8 Plus', { width: 414, height: 449 }],
  ['a tall phone', { width: 412, height: 640 }],
  ['a tablet', { width: 800, height: 900 }],
] as const;

// Given phones of different sizes
// When Kart shows its stars
// Then every star is on the screen and above the text, never behind it
test.each(phones)('all stars are above the text on %s', (_name, area) => {
  const { place } = fitMap(area);

  for (const star of [...mapStars, NORTH_STAR]) {
    const { x, y } = place(star);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(area.width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(area.height);
  }
});

// Given a phone with the same size as the drawing
// When Kart shows its stars
// Then they are exactly where they were drawn
test('the stars are where they were drawn', () => {
  expect(mapStars.map(fitMap(DRAWN_MAP).place)).toEqual(mapStars.map(({ x, y }) => ({ x, y })));
});
