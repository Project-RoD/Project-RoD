import { expect, jest, test } from '@jest/globals';
import { act, ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, TestInstance } from 'test-renderer';
import { Menu } from '../components/Menu';

const mockPhone = { systemBar: 0 };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: mockPhone.systemBar }) }));

const screens = ['index', 'map', 'media', 'games', 'you', 'chat'];

async function showMenu(openScreen: string) {
  const routes = screens.map((name) => ({ name, key: `${name}-key` }));
  const state = { routes, index: screens.indexOf(openScreen) } as ComponentProps<typeof Menu>['state'];
  const navigateToTab = jest.fn();
  const root = createRoot();
  await act(async () => { root.render(<Menu state={state} navigateToTab={navigateToTab} />); });
  const tabs = root.container.queryAll((e) => e.props.accessibilityRole === 'tab');
  return { menu: root.container, tabs, navigateToTab };
}
const tap = (e: TestInstance) => act(async () => { e.props.onClick({ stopPropagation() {} }); });
const isLit = (tab: TestInstance) => tab.props.accessibilityState.selected;

// Given the menu
// When you tap each item
// Then it opens its own screen
test.each([[0, 'index'], [1, 'map'], [2, 'media'], [3, 'games'], [4, 'you']])('item %s opens %s', async (item, screen) => {
  const { tabs, navigateToTab } = await showMenu('chat');
  expect(tabs).toHaveLength(5);

  await tap(tabs[item]);

  expect(navigateToTab).toHaveBeenCalledWith(`${screen}-key`);
});

// Given an open screen
// When the menu is shown
// Then only that item is lit up, and none of them in the chat, which isn't in the menu
test('only the open screen is lit up', async () => {
  expect((await showMenu('media')).tabs.map(isLit)).toEqual([false, false, true, false, false]);
  expect((await showMenu('chat')).tabs.map(isLit)).toEqual([false, false, false, false, false]);
});

// Given a phone with its own buttons at the bottom
// When the menu is shown
// Then the menu grows, so its items stay above those buttons
test('the menu stays above the buttons of the phone', async () => {
  const sizes = async (systemBar: number) => {
    mockPhone.systemBar = systemBar;
    const [bar] = (await showMenu('index')).menu.queryAll((e) => e.props.accessibilityRole === 'tablist');
    const { height, paddingBottom } = StyleSheet.flatten(bar.props.style);
    return { height, paddingBottom };
  };

  expect(await sizes(0)).toEqual({ height: 80, paddingBottom: 14 });
  expect(await sizes(48)).toEqual({ height: 128, paddingBottom: 62 });
});
