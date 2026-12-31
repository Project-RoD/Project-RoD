import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { setAudioModeAsync } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { readAloud } from './read_aloud';
import { readItem, saveItem } from './storage';
import { getVoice } from './talk_api';

export const VOICE_KEY = 'rod_read_aloud_v1';

/** RoD's voice in Skriv. Off until you turn it on, because every reply that is read aloud costs money. */
export function useVoice() {
  const [isOn, setIsOn] = useState(false);
  const now = useRef(false); // The same as isOn, also between two renders
  const changed = useRef(false);
  const isSeen = useRef(false); // False when another screen, such as the list of chats, is on top
  const turn = useRef(0); // Goes up when RoD must stop, or when there is something newer to read
  const stopSound = useRef<(() => void) | null>(null);

  const set = (on: boolean) => {
    now.current = on;
    setIsOn(on);
  };

  const stop = () => {
    turn.current++;
    stopSound.current?.();
    stopSound.current = null;
  };

  const toggle = () => {
    changed.current = true;
    set(!now.current);
    if (!now.current) stop();
    saveItem(VOICE_KEY, now.current ? 'on' : 'off').catch((e) => console.warn('Could not save the voice choice', e));
  };

  const read = async (text: string) => {
    stop();
    if (!now.current || !isSeen.current || AppState.currentState !== 'active') return;
    const mine = turn.current;
    try {
      const voice = await getVoice(text);
      // Without playsInSilentMode, RoD is silent when the phone is on vibrate
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (mine === turn.current) stopSound.current = readAloud({ text, voice, onWord: () => {} }).stop;
    } catch (e) {
      console.warn('The voice failed, so RoD only writes', e);
    }
  };

  const latestStop = useRef(stop);
  useEffect(() => { latestStop.current = stop; });
  useFocusEffect(
    useCallback(() => {
      isSeen.current = true;
      return () => {
        isSeen.current = false;
        latestStop.current();
      };
    }, []),
  );
  useEffect(() => {
    readItem(VOICE_KEY)
      .then((saved) => { if (!changed.current) set(saved === 'on'); })
      .catch((e) => console.warn('Could not read the voice choice', e));
  }, []);

  return { isOn, toggle, read, stop };
}
