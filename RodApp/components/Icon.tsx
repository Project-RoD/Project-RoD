import { ReactNode } from 'react';
import { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../constants/theme';

// Every icon in the app, drawn as lines on a 24 x 24 grid
const icons = {
  back: <Path d="M15 5l-7 7 7 7" />,
  forward: <Path d="M9 5l7 7-7 7" />,
  close: <Path d="M6 6l12 12M18 6L6 18" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  check: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  pen: <Path d="M4.5 19.5l1-4L16.5 4.5l3 3L8.5 18.5zM14 7l3 3" />,
  list: <Path d="M5 7h14M5 12h14M5 17h9" />,
  lightbulb: <Path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.8 1-.8 1.5v.5H9.3V16c0-.5-.2-1-.8-1.5z" />,
  down: <Path d="M12 5v14M6 13l6 6 6-6" />,
  send: <Path d="M12 19V5M6 11l6-6 6 6" />,
  sound: <Path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4" />,
  speakerOn: (
    <Path d="M4.5 10v4h3l4.5 3.5v-11L7.5 10zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7.3a7 7 0 0 1 0 9.4" />
  ),
  speakerOff: <Path d="M4.5 10v4h3l4.5 3.5v-11L7.5 10zM16 10l4 4M20 10l-4 4" />,
  mic: (
    <>
      <Rect x={9} y={3} width={6} height={11} rx={3} />
      <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  keyboard: (
    <>
      <Rect x={3} y={6} width={18} height={12} rx={3} />
      <Path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" />
    </>
  ),
  home: <Path d="M4 11l8-7 8 7v8.5H4z" />,
  map: (
    <>
      <Circle cx={5} cy={17} r={1.6} />
      <Circle cx={10} cy={7} r={1.6} />
      <Circle cx={19} cy={5} r={1.6} />
      <Circle cx={17} cy={18} r={1.6} />
      <Path d="M5.8 15.5l3.4-6.9M11.6 6.7l5.8-1.3M18.8 6.7l-1.6 9.6" />
    </>
  ),
  media: <Path d="M12 6.5C10 5 7.5 4.5 4 4.5v13.5c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4.5c-3.5 0-6 .5-8 2zM12 6.5V20" />,
  games: (
    <>
      <Rect x={4} y={4} width={6.5} height={6.5} rx={1.2} />
      <Rect x={13.5} y={4} width={6.5} height={6.5} rx={1.2} />
      <Rect x={4} y={13.5} width={6.5} height={6.5} rx={1.2} />
      <Rect x={13.5} y={13.5} width={6.5} height={6.5} rx={1.2} />
    </>
  ),
  you: (
    <>
      <Circle cx={12} cy={8.5} r={4} />
      <Path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

type IconProps = { name: IconName; size?: number; color?: ColorValue; lineWidth?: number };

export function Icon({ name, size = 24, color = colors.textSoft, lineWidth = 1.6 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={lineWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </Svg>
  );
}
