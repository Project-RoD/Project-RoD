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
  bubbleYou: '#23262D',
  field: '#16181D',
  button: '#ECEDF0',
  buttonText: '#0A0B0D',
  buttonSecond: '#1C1F25',
  buttonSecondText: '#F1F2F4',
  menu: '#08090C',
  switchOff: '#2B2F37',
  line: 'rgba(255, 255, 255, 0.1)',
  star: '#FFFFFF',
  starLocked: '#A3A8B3',
  mapRing: 'rgba(230, 234, 245, 0.06)',
  correction: '#F0BE90', // Only for corrections and mistakes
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
  talking: style(500, 41, 47, -0.03),
  headline: style(500, 40, 45, -0.035),
  screenTitle: style(500, 38, 43, -0.03),
  newsHeadline: style(500, 30, 35, -0.03),
  sectionTitle: style(500, 24, 30, -0.02),
  row: style(500, 18, 23),
  rowPlain: style(400, 18, 23),
  body: style(400, 17, 25),
  button: style(600, 17, 25),
  description: style(400, 16, 23),
  label: style(400, 15, 20),
  menu: style(500, 14, 18),
};
