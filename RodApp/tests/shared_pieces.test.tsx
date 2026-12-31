import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import { Button, IconButton } from '../components/Button';
import { Row, SwitchRow } from '../components/Row';
import { TopBar } from '../components/TopBar';

jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useReducedMotion: () => false }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: mockNotch.height }) }));
const mockNotch = { height: 0 };

const onPress = jest.fn();
beforeEach(() => { onPress.mockClear(); mockNotch.height = 0; });

async function show(element: ReactElement) {
  const root = createRoot();
  await act(async () => { root.render(element); });
  return root.container;
}
const words = (e: TestInstance): string => (
  e.children.map((child) => (typeof child === 'string' ? child : words(child))).join('')
);
const withRole = (screen: TestInstance, role: string) => screen.queryAll((e) => e.props.accessibilityRole === role);
const tap = (e: TestInstance) => act(async () => { e.props.onClick?.({ stopPropagation() {} }); });

// Given a button that can't be used yet, such as "Choose a level" before you have picked one
// When you tap it
// Then nothing happens, and screen readers say that it is off
test('a disabled button does nothing', async () => {
  const [button] = withRole(await show(<Button text="Choose a level" disabled onPress={onPress} />), 'button');
  await tap(button);

  expect(onPress).not.toHaveBeenCalled();
  expect(button.props.accessibilityState.disabled).toBe(true);
});

// Given a button that can be used
// When you tap it
// Then it does its job once
test('a button does its job when you tap it', async () => {
  const [button] = withRole(await show(<Button text="Snakk med RoD" onPress={onPress} />), 'button');
  await tap(button);

  expect(onPress).toHaveBeenCalledTimes(1);
});

// Given a button with only an icon
// When someone uses a screen reader, or has trouble hitting small things
// Then it has a name, and is at least 44 x 44
test.each(['plain', 'dark', 'light'] as const)('a %s icon button has a name and is big enough to tap', async (look) => {
  const screen = await show(<IconButton icon="close" look={look} label="Avslutt" onPress={onPress} />);
  const [button] = withRole(screen, 'button');
  const { width, height } = StyleSheet.flatten(button.props.style);

  expect(button.props.accessibilityLabel).toBe('Avslutt');
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
});

// Given a row that only shows something, and a row that opens something
// When someone uses a screen reader
// Then only the second one is a button
test('a row is only a button when it opens something', async () => {
  expect(withRole(await show(<Row title="Dager på rad" value="5" />), 'button')).toHaveLength(0);

  const [row] = withRole(await show(<Row title="Nivå" value="A2" arrow onPress={onPress} />), 'button');
  await tap(row);
  expect(onPress).toHaveBeenCalledTimes(1);
});

// Given a setting that is on or off
// When you tap anywhere on its row
// Then it asks for the opposite, and screen readers say its name and what it was
test.each([true, false])('a switch that is %s changes to the opposite', async (on) => {
  const onChange = jest.fn();
  const [control] = withRole(await show(<SwitchRow title="Les svarene høyt" on={on} onChange={onChange} />), 'switch');
  await tap(control);

  expect(words(control)).toBe('Les svarene høyt');
  expect(control.props.accessibilityState.checked).toBe(on);
  expect(onChange).toHaveBeenCalledWith(!on);
});

// Given phones with and without a tall notch
// When a screen has a top bar
// Then the bar is where the drawing has it, but never under the notch
test.each([[0, 28], [24, 28], [59, 59]])('with a notch of %s, the top bar starts at %s', async (notch, start) => {
  mockNotch.height = notch;
  const screen = await show(<TopBar title="Innstillinger" onBack={onPress} />);
  const [bar] = screen.queryAll((e) => StyleSheet.flatten(e.props.style)?.marginTop !== undefined);

  expect(StyleSheet.flatten(bar.props.style).marginTop).toBe(start);
});
