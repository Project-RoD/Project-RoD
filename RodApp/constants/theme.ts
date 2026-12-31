import type { TextStyle } from 'react-native';

// The look of the app, in one place. Every screen takes its colours, fonts and text sizes from here,
// so a light theme only needs another set of colours.

export const colors = {
  background: '#060709',
  backgroundMiddle: '#090A0D',
  backgroundTop: '#0F1115',
  text: '#F1F2F4',
  textSoft: '#B9BDC6',
  textQuiet: '#9095A0',
  bubbleRod: '#111317',
  bubbleRodText: '#E6EAF3',
  bubbleYou: '#23262D',
  bubbleYouText: '#FFFFFF',
  field: '#16181D',
  button: '#ECEDF0',
  buttonText: '#0A0B0D',
  buttonSecond: '#1C1F25',
  buttonSecondText: '#F1F2F4',
  menu: '#08090C',
  switchOff: '#2B2F37',
  // Ordle
  tileAbsent: '#15171C',
  tileBorder: '#262930',
  tileTyped: '#5A5F6A',
  keyAbsent: '#0B0C0F',
  keyAbsentText: '#7E838E',
  keyWide: '#2B2F37',
  line: 'rgba(255, 255, 255, 0.1)',
  star: '#FFFFFF',
  starLocked: '#A3A8B3',
  starLine: 'rgba(230, 234, 245, 0.6)',
  picture: '8, 9, 12', // Red, green and blue. Pictures fade into this
  mapRing: 'rgba(230, 234, 245, 0.06)',
  shape: '#E6EAF5',
  correction: '#F0BE90', // Only for corrections and mistakes
  correctionStar: '#FFE7D0',
  mic: '#F1F2F4',
  micLight: '226, 233, 255', // Red, green and blue, because the light fades out
  // The words in Snakk, from the big message and outwards. They get dimmer by being see-through, which is much lighter work
  // for the phone than changing the colour of every word. On the dark sky, RoD's end up as #FFFFFF, #C6C9D1, #A0A5AF and
  // #858A95, and yours as #D9E7FF, #AAB5C8, #8B94A3 and #747C89
  talkRod: { words: ['#FFFFFF', '#F2F6FF', '#EAF1FF', '#E5EDFF'], light: [1, 0.812, 0.673, 0.567] },
  talkYou: { words: ['#D9E7FF'], light: [1, 0.776, 0.624, 0.518] },
};

// Android picks a font file by name, so each weight is its own font. Don't use fontWeight.
export const fontFiles = {
  SchibstedGrotesk400: require('../assets/fonts/SchibstedGrotesk_400Regular.ttf'),
  SchibstedGrotesk500: require('../assets/fonts/SchibstedGrotesk_500Medium.ttf'),
  SchibstedGrotesk600: require('../assets/fonts/SchibstedGrotesk_600SemiBold.ttf'),
};

function style(weight: 400 | 500 | 600, fontSize: number, lineHeight: number, spacing = 0): TextStyle {
  return {
    fontFamily: `SchibstedGrotesk${weight}`,
    fontSize,
    lineHeight,
    letterSpacing: fontSize * spacing,
    includeFontPadding: false, // Otherwise Android adds space above and below
  };
}

export const type = {
  bigMoment: style(500, 46, 52, -0.03),
  yourLevel: style(500, 62, 66, -0.04),
  headline: style(500, 40, 45, -0.035),
  screenTitle: style(500, 38, 43, -0.03),
  newsHeadline: style(500, 30, 35, -0.03),
  gameTitle: style(500, 32, 37, -0.03),
  sectionTitle: style(500, 24, 30, -0.02),
  tabTitle: style(500, 24, 32, -0.02),
  row: style(500, 18, 23),
  rowPlain: style(400, 18, 23),
  body: style(400, 17, 25),
  bodyStrong: style(600, 17, 25),
  button: style(600, 17, 25),
  smallTitle: style(600, 16, 24),
  textButton: style(500, 16, 24),
  level: style(500, 30, 36, -0.02),
  groupTitle: style(500, 15, 19),
  chatName: style(500, 18, 24),
  lastMessage: style(400, 16, 22),
  rightVersion: style(500, 23, 30, -0.02),
  said: style(400, 17, 24),
  hint: style(400, 16, 24),
  description: style(400, 16, 23),
  published: style(400, 16, 20),
  reason: style(400, 15, 21),
  about: style(400, 17, 24),
  gameStatus: style(400, 15, 22),
  label: style(400, 15, 20),
  labelStrong: style(600, 15, 20),
  menu: style(500, 14, 18),
  key: style(500, 17, 22),
  keyWide: style(500, 16, 20),
};

/** The words in Snakk. The longer the message, the smaller the text. */
export function talkingStyle(text: string) {
  if (text.length <= 70) return style(500, 41, 47, -0.03);
  if (text.length <= 140) return style(500, 34, 40, -0.03);
  if (text.length <= 260) return style(500, 29, 35, -0.03);
  return style(500, 24, 30, -0.03);
}
