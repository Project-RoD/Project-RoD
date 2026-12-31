import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { SavedCorrection } from '../utils/corrections';
import { useCorrections } from '../utils/use_corrections';

const mockAsk = jest.fn<(chat: number) => Promise<SavedCorrection[]>>();
jest.mock('../utils/talk_api', () => ({ getCorrections: (chat: number) => mockAsk(chat) }));

const correction = (messageId: number): SavedCorrection => (
  { messageId, said: 'Jeg skal butikken', right: 'Jeg skal til butikken', reason: 'You go to a place.' }
);

let found: ReturnType<typeof useCorrections>;
const look = (now: typeof found) => { found = now; };
function Chat({ id, newest }: { id: number | null; newest?: number }) {
  look(useCorrections(id, newest));
  return null;
}
let root: ReturnType<typeof createRoot>;
const show = (id: number | null, newest?: number) => act(async () => { root.render(<Chat id={id} newest={newest} />); });
const seconds = (count: number) => act(async () => { await jest.advanceTimersByTimeAsync(count * 1000); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockAsk.mockReset().mockResolvedValue([]);
  root = createRoot();
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});

// Given RoD has just answered
// When the correction is ready a few seconds later
// Then it shows up by itself, on the right message, and the app stops asking
test('a correction shows up a few seconds after the answer', async () => {
  await show(7, 3);
  await seconds(1);
  expect(found).toEqual({});

  mockAsk.mockResolvedValue([correction(3)]);
  await seconds(4);
  expect(Object.keys(found)).toEqual(['3']);
  expect(found[3]!.reason).toBe('You go to a place.');

  const asked = mockAsk.mock.calls.length;
  await seconds(60);
  expect(mockAsk).toHaveBeenCalledTimes(asked);
});

// Given a message without mistakes
// When no correction comes
// Then the app gives up after a while
test('it stops asking when nothing comes', async () => {
  await show(7, 3);
  await seconds(30);
  const asked = mockAsk.mock.calls.length;

  await seconds(300);

  expect(mockAsk).toHaveBeenCalledTimes(asked);
});

// Given a message with a correction
// When you send the next message, and get a correction there too
// Then the first one is still the same, so its message isn't drawn again
test('the corrections you have stay the same', async () => {
  mockAsk.mockResolvedValue([correction(3)]);
  await show(7, 3);
  await seconds(0);
  const first = found[3];

  mockAsk.mockResolvedValue([correction(5), correction(3)]);
  await show(7, 5);
  await seconds(0);

  expect(found[5]).toBeTruthy();
  expect(found[3]).toBe(first);
});

// Given a chat with a correction
// When you open another chat, or the app can't reach the backend
// Then nothing from the first chat is shown, and the conversation goes on
test('corrections stay in their own chat', async () => {
  mockAsk.mockResolvedValue([correction(3)]);
  await show(7, 3);
  await seconds(0);

  mockAsk.mockRejectedValue(new Error('No connection'));
  await show(8, 9);
  await seconds(1);
  expect(found).toEqual({});

  mockAsk.mockClear();
  await show(null);
  await seconds(30);
  expect(mockAsk).not.toHaveBeenCalled();
});
