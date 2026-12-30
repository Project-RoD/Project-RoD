import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer';
import { Button } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { Loading } from '../components/Loading';

const mockPhone = { systemBar: 0, reduceMotion: false };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: mockPhone.systemBar }) }));
jest.mock('react-native-reanimated', () => (
  { __esModule: true, default: { View: 'View' }, useReducedMotion: () => mockPhone.reduceMotion }
));
jest.mock('../components/Sky', () => ({ Floating: ({ children }: { children: unknown }) => children }));

beforeEach(() => { Object.assign(mockPhone, { systemBar: 0, reduceMotion: false }); });

async function show(element: ReactElement) {
  const root = createRoot();
  await act(async () => { root.render(element); });
  return root.container;
}
const styleOf = (e: { props: Record<string, any> }) => StyleSheet.flatten(e.props.style) ?? {};

// Given something that is loading
// When someone uses a screen reader
// Then it says what we are waiting for, because the stars alone say nothing
test('loading is read aloud', async () => {
  const [stars] = (await show(<Loading label="Henter nyhetene" />))
    .queryAll((e) => e.props.accessibilityRole === 'progressbar');

  expect(stars.props.accessibilityLabel).toBe('Henter nyhetene');
});

// Given something that is loading
// When the phone is set to reduce motion
// Then the three stars stand still, and otherwise they twinkle
test.each([[false, 3], [true, 0]])('with reduce motion %s, %s stars twinkle', async (reduceMotion, moving) => {
  mockPhone.reduceMotion = reduceMotion;
  const screen = await show(<Loading label="Henter nyhetene" />);

  expect(screen.queryAll((e) => styleOf(e).animationName !== undefined)).toHaveLength(moving);
  expect(screen.queryAll((e) => styleOf(e).opacity === 0.7)).toHaveLength(3 - moving);
});

// Given something that is loading
// When the three stars are shown
// Then they are 24 apart, as in the drawing. A phone ignores a gap below 0
test('the stars are as close as they were drawn', async () => {
  const [stars] = (await show(<Loading label="Henter nyhetene" />))
    .queryAll((e) => e.props.accessibilityRole === 'progressbar');
  const [star] = stars.queryAll((e) => styleOf(e).animationName !== undefined);
  const [glow] = star.queryAll((e) => styleOf(e).backgroundImage !== undefined);
  const { marginHorizontal = 0 } = styleOf(star);
  const { gap = 0 } = styleOf(stars);

  expect(styleOf(glow).width + 2 * marginHorizontal + Math.max(0, gap)).toBe(24);
});

// Given something that went wrong
// When you tap the button
// Then it does its job
test('you can always do something about it', async () => {
  const tryAgain = jest.fn();
  const screen = await show(
    <CalmMessage title="Fikk ikke hentet nyhetene" text="Sjekk at du har nett, og prøv igjen.">
      <Button text="Prøv igjen" onPress={tryAgain} />
    </CalmMessage>
  );
  const [button] = screen.queryAll((e) => e.props.accessibilityRole === 'button');
  await act(async () => { button.props.onClick({ stopPropagation() {} }); });

  expect(tryAgain).toHaveBeenCalledTimes(1);
});

// Given phones with and without their own buttons at the bottom
// When a message is shown
// Then the button is where it was drawn, but never under the phone's buttons. The menu takes care of that itself
test.each([
  [0, false, 28],
  [48, false, 60],
  [48, true, 20],
])('with a system bar of %s and menu %s, there is %s below the button', async (systemBar, aboveMenu, space) => {
  mockPhone.systemBar = systemBar;
  const screen = await show(<CalmMessage title="Hei" text="Hei" aboveMenu={aboveMenu}>{null}</CalmMessage>);

  expect(screen.queryAll((e) => styleOf(e).paddingBottom === space)).toHaveLength(1);
});
