// Decides how strong the light is while you speak, and when a recording should stop by itself.

import { Platform } from 'react-native';

const SECOND = 1000;
const ASK_AFTER = 15 * SECOND; // "Er du der fortsatt?"
const STOP_AFTER = 20 * SECOND;
const LONGEST = 120 * SECOND; // In a noisy room it may never get quiet
const SPEECH_SECONDS = 0.2 * SECOND; // Longer than a click

// Loudness from the phone: 0 dB is the loudest possible, and everything below the limit is silence.
// On a real Android phone, breathing was never above -36, and quiet talking was mostly between -15 and -30.
// iPhones measure in another way that gives lower numbers, and haven't been tried yet
const ANDROID_LIMIT = -30;
const IPHONE_LIMIT = -40;
const LOUD = -10;

export type Listening = {
  /** How strong the light is, from 0 to 1 */
  level: number;
  /** It has been quiet for so long that RoD asks if you are there */
  quiet: boolean;
  /** Set when the recording should stop by itself */
  stop: 'send' | 'close' | null;
  spoke: boolean;
  startedAt: number;
  heardAt: number;
  soundSince: number | null;
  /** Louder than this is talking */
  limit: number;
};

export function startListening(now = Date.now(), phone: string = Platform.OS): Listening {
  const limit = phone === 'android' ? ANDROID_LIMIT : IPHONE_LIMIT;
  return { level: 0.4, quiet: false, stop: null, spoke: false, startedAt: now, heardAt: now, soundSince: null, limit };
}

/** Call this several times a second. loudness: undefined on phones that can't measure it */
export function listen(before: Listening, loudness: number | undefined, now = Date.now()): Listening {
  const hasSound = loudness === undefined || loudness > before.limit;
  const soundSince = hasSound ? before.soundSince ?? now : null;
  const isTalking = soundSince !== null && now - soundSince >= SPEECH_SECONDS;
  const spoke = before.spoke || isTalking;
  const heardAt = isTalking ? now : before.heardAt;
  const silence = now - heardAt;
  const tooLong = silence >= STOP_AFTER || now - before.startedAt >= LONGEST;
  return {
    ...before,
    level: hasSound ? brightness(loudness, before.limit) : 0,
    quiet: silence >= ASK_AFTER,
    stop: tooLong ? (spoke ? 'send' : 'close') : null,
    spoke,
    heardAt,
    soundSince,
  };
}

function brightness(loudness: number | undefined, limit: number) {
  if (loudness === undefined) return 0.4;
  return Math.min(1, 0.25 + 0.75 * ((loudness - limit) / (LOUD - limit)));
}
