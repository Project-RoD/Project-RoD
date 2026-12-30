import { useCallback, useEffect, useRef } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const GO_DARK_AFTER = 3 * 60 * 1000;
const NAME = 'snakk'; // While developing, Expo also keeps the screen on, with its own name

/**
 * Keeps the phone's screen on. When nothing has happened for 3 minutes, the phone goes dark as normal.
 * happening: something that changes when things happen by themselves. Call the function you get back when the user does something.
 */
export function useScreenOn(happening: string) {
  const isOn = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const letItGoDark = useCallback(() => {
    clearTimeout(timer.current);
    if (!isOn.current) return;
    isOn.current = false;
    deactivateKeepAwake(NAME).catch((e) => console.warn('Could not let the screen go dark', e));
  }, []);

  const keepOn = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(letItGoDark, GO_DARK_AFTER);
    if (isOn.current) return;
    isOn.current = true;
    activateKeepAwakeAsync(NAME).catch((e) => {
      isOn.current = false;
      console.warn('Could not keep the screen on', e);
    });
  }, [letItGoDark]);

  useEffect(() => { keepOn(); }, [happening, keepOn]);
  useEffect(() => letItGoDark, [letItGoDark]);
  return keepOn;
}
