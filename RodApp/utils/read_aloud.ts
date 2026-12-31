import { createAudioPlayer } from 'expo-audio';
import { toWords } from './floating_words';
import type { SpokenWord, Voice } from './talk_api';

const CHECK_EVERY = 50;
const LONGEST_STOP = 5000; // If the sound hangs, show the rest of the words anyway
const WORD_EVERY = 260; // When there is no sound to follow

type ReadAloud = {
  text: string;
  /** null if the voice failed. Then the words still light up, only without sound */
  voice: Voice | null;
  /** How many words have been said so far */
  onWord: (count: number) => void;
};

/** Plays a reply, and tells which words have been said. done is finished when the last word is. */
export function readAloud({ text, voice, onWord }: ReadAloud): { done: Promise<void>; stop: () => void } {
  const total = toWords(text).length;
  // The words are lit by the clock of the sound, so they stay together even if it stops for a moment
  const times = voice?.words.length === total ? voice.words : null;
  const player = voice ? createAudioPlayer({ uri: voice.url }) : null;
  let stopped = false;
  let finished = false;

  const run = async () => {
    let shown = 0;
    const show = (count: number) => {
      if (count > shown) onWord(shown = count);
    };
    if (player) {
      // Don't use player.playing for this. It is also false while the sound stops to load more
      let hasEnded = false;
      player.addListener('playbackStatusUpdate', ({ didJustFinish }) => { hasEnded ||= didJustFinish; });
      player.play();
      let position = 0;
      let movedAt = Date.now();
      while (!stopped && !hasEnded && Date.now() - movedAt < LONGEST_STOP) {
        await wait(CHECK_EVERY);
        if (player.currentTime > position) {
          position = player.currentTime;
          movedAt = Date.now();
        }
        if (position > 0) show(wordsAt(position, times, total));
      }
    }
    while (!stopped && shown < total) {
      await wait(player ? 0 : WORD_EVERY);
      if (!stopped) show(shown + 1);
    }
  };

  const done = run()
    .catch((e) => {
      console.warn('Could not play the voice', e);
      if (!stopped) onWord(total);
    })
    .finally(() => {
      finished = true;
      player?.remove();
    });
  const stop = () => {
    stopped = true;
    if (!finished) player?.pause(); // On phones, the sound goes on after remove()
  };
  return { done, stop };
}

function wordsAt(seconds: number, times: SpokenWord[] | null, total: number) {
  if (times) return times.filter((word) => word.start <= seconds).length;
  return Math.min(total, 1 + Math.floor((seconds * 1000) / WORD_EVERY));
}

export function wait(ms: number) {
  return new Promise<void>((resolve) => { setTimeout(resolve, ms); });
}
