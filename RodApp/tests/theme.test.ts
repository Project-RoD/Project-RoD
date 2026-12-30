import { expect, test } from '@jest/globals';
import { fontFiles, type } from '../constants/theme';

const styles = Object.entries(type);

// Given a text style with a font the app doesn't load
// When it is used on a screen
// Then the phone silently shows its own font instead, so that must never happen
test.each(styles)('the text style "%s" uses a font the app loads', (_name, style) => {
  expect(Object.keys(fontFiles)).toContain(style.fontFamily);
});

// Given that some people find small text hard to read
// When a text style is added
// Then it is never smaller than 14
test.each(styles)('the text style "%s" is big enough to read', (_name, style) => {
  expect(style.fontSize).toBeGreaterThanOrEqual(14);
});
