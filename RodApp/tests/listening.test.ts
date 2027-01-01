import { expect, test } from '@jest/globals';
import { listen, startListening } from '../utils/listening';

const TALKING = -20;
const SILENCE = -60;

// Plays sounds for the microphone, measured 10 times a second. sounds: how loud, and for how many seconds
function record(...sounds: [loudness: number | undefined, seconds: number][]) {
  let now = 0;
  let state = startListening(now);
  for (const [loudness, seconds] of sounds) {
    for (let i = 0; i < seconds * 10 && !state.stop; i++) state = listen(state, loudness, now += 100);
  }
  return { ...state, seconds: now / 1000 };
}

// Given someone who is thinking about what to say
// When it has been quiet for 15 seconds
// Then RoD asks if they are there, and stops asking when they speak again
test('RoD asks if you are there after 15 seconds', () => {
  expect(record([TALKING, 2], [SILENCE, 14.9])).toMatchObject({ quiet: false, stop: null });
  expect(record([TALKING, 2], [SILENCE, 15.1])).toMatchObject({ quiet: true, stop: null });
  expect(record([TALKING, 2], [SILENCE, 16], [TALKING, 0.3])).toMatchObject({ quiet: false, stop: null });
});

// Given 20 seconds of silence
// When the user has said something, or nothing, or only made a click
// Then what they said is sent, and nothing is sent if they didn't speak
test.each([
  ['spoke', TALKING, 2, 'send'], ['said nothing', SILENCE, 2, 'close'], ['made a click', TALKING, 0.1, 'close'],
])('after 20 seconds of silence, someone who %s: %s dB for %s s -> %s', (_who, loudness, seconds, stop) => {
  const end = record([loudness, seconds], [SILENCE, 30]);

  expect(end.stop).toBe(stop);
  expect(end.seconds).toBeLessThanOrEqual(22.1);
});

// Given a noisy room, or a phone that can't measure sound
// When it never gets quiet
// Then the recording still stops after 2 minutes
test.each([TALKING, undefined])('a recording never goes on forever (%s dB)', (loudness) => {
  expect(record([loudness, 600])).toMatchObject({ stop: 'send', seconds: 120 });
});

// Given someone who speaks
// When they speak louder
// Then the light gets stronger, and it is never outside 0 to 1
test('the light follows your voice', () => {
  const light = [SILENCE, -39, -30, -20, -5, 0].map((loudness) => record([loudness, 0.1]).level);

  expect(light[0]).toBe(0);
  expect(light).toEqual([...light].sort((a, b) => a - b));
  expect(Math.max(...light)).toBe(1);
});

// Measured with a real Android phone in a quiet room, 10 times a second
const BREATHING = [
  -52, -48, -43, -40, -42, -43, -43, -44, -45, -43, -47, -47, -45, -44, -43, -41, -42, -40, -38, -37, -39, -38, -42,
  -43, -44, -43, -43, -41, -42, -42, -43, -41, -44, -43, -43, -47, -40, -44, -43, -42, -41, -42, -44, -43, -44, -44,
  -43, -42, -43, -44, -46, -46, -45, -40, -41, -40, -40, -36, -42, -42, -43, -47, -44, -43, -42, -43, -41, -42, -44,
  -44, -46, -46, -41, -40, -37, -37, -39, -40, -40, -40, -41, -42, -41, -45, -44, -45, -46, -44, -45, -45, -43, -46,
  -41, -41, -44, -41, -39, -37, -42, -40, -40, -44, -44, -43, -41, -40, -41, -41, -42, -44, -43, -42, -45, -44, -40,
  -36, -38, -39, -39, -41, -43, -42, -41, -44, -45, -45, -45, -46, -43, -45, -41, -42, -42, -44, -44, -44, -44, -45,
  -44, -44, -42, -41, -41, -38, -42, -45, -43, -44, -43, -45, -44, -43, -46, -47, -44, -39, -40, -40, -40, -41, -42,
  -44, -45, -42, -40, -41, -41, -45, -42, -43, -45, -42, -43, -44, -46, -46, -45, -43, -45, -44, -42, -42, -41, -40,
  -41, -43, -45, -43, -47, -49, -44, -44, -44, -45, -41, -41, -45, -39, -39, -38, -36, -40, -45, -44, -39,
];
const QUIET_TALKING = [
  -62, -52, -47, -41, -40, -36, -38, -40, -39, -42, -42, -44, -47, -46, -45, -40, -19, -17, -20, -30, -22, -19, -25,
  -22, -24, -21, -21, -23, -20, -19, -25, -40, -17, -24, -22, -15, -15, -17, -24, -42, -16, -18, -20, -39, -17, -22,
  -23, -22, -25, -23, -18, -22, -21, -22, -26, -23, -19, -21, -24, -16, -18, -20, -23, -26, -23, -26, -26, -33, -14,
  -13, -18, -24, -27, -30, -31, -44, -42, -42, -37, -29, -21, -20, -25, -26, -22, -24, -24, -38, -21, -25, -24, -29,
  -19, -20, -26, -25, -25, -38, -25, -29, -23, -23, -23, -41, -25, -24, -27, -27, -22, -23, -26, -22, -20, -23, -22,
  -22, -22, -24, -24, -27, -29, -31, -34, -29, -26, -26, -32, -26, -36, -31, -30, -26, -28, -29, -40, -22, -26, -26,
  -42, -14,
];

function playOnAndroid(recording: number[], seconds: number) {
  let state = startListening(0, 'android');
  const seen = { asked: 0, stopped: 0 };
  for (let i = 1; i <= seconds * 10 && !state.stop; i++) {
    state = listen(state, recording[i % recording.length], i * 100);
    if (state.quiet) seen.asked ||= i / 10;
    if (state.stop) seen.stopped = i / 10;
  }
  return { ...state, ...seen };
}

// Given someone who only breathes
// When 15 and then 20 seconds have passed
// Then RoD asks if they are there, and then stops without sending anything
test('breathing is silence', () => {
  expect(playOnAndroid(BREATHING, 60)).toMatchObject({ asked: 15, stopped: 20, stop: 'close', level: 0 });
});

// Given someone who talks quietly, so nobody wakes up
// When they talk for almost 2 minutes
// Then RoD never asks if they are there, and never stops them
test('quiet talking is not silence', () => {
  expect(playOnAndroid(QUIET_TALKING, 119)).toMatchObject({ asked: 0, stopped: 0, spoke: true });
});

// Given someone who has been silent for 10 seconds
// When something makes a short noise
// Then the 15 seconds go on, and don't start over again
test('a short noise does not count as talking', () => {
  expect(record([TALKING, 2], [SILENCE, 10], [TALKING, 0.1], [SILENCE, 5])).toMatchObject({ quiet: true });
});
