import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/** Runs every time the screen opens, and when the user comes back to the app. It may be another day by then. */
export function useOnOpen(open: () => void) {
  const latest = useRef(open);
  useEffect(() => { latest.current = open; });
  useFocusEffect(useCallback(() => {
    latest.current();
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') latest.current(); });
    return () => appState.remove();
  }, []));
}
