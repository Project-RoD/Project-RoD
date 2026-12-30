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
  expect(record([TALKING, 2], [SILENCE, 16], [TALKING, 0.1])).toMatchObject({ quiet: false, stop: null });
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
