import { useEffect, useRef, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { getStreak } from './talk_api';
import { useOnOpen } from './use_on_open';

/** How many days in a row the user has practised, or null until we know. */
export function useStreak(): number | null {
  const [streak, setStreak] = useState<number | null>(null);
  const load = () => getStreak().then(setStreak, (e) => console.warn('Could not get the days in a row', e));

  useOnOpen(load);
  const latest = useRef(load);
  useEffect(() => {
    const practised = DeviceEventEmitter.addListener('streakUpdate', () => latest.current());
    return () => practised.remove();
  }, []);
  return streak;
}
