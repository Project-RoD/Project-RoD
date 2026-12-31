import { createContext, ReactNode, useContext, useMemo } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { useSavedSwitch } from './use_saved_switch';

const SkyMoves = createContext<{ isOn: boolean; change: (on: boolean) => void }>({ isOn: true, change: () => {} });

/** Goes around the whole app, so every screen knows if things may move. */
export function SkyMovesProvider({ children }: { children: ReactNode }) {
  const [isOn, change] = useSavedSwitch('rod_sky_moves_v1', true);
  const value = useMemo(() => ({ isOn, change }), [isOn, change]);
  return <SkyMoves value={value}>{children}</SkyMoves>;
}

/** The setting "Himmelen følger telefonen". */
export const useSkyMoves = () => useContext(SkyMoves);

/** True when nothing should drift or slide: the phone is set to reduce motion, or the setting is off. */
export function useCalm(): boolean {
  const phoneIsCalm = useReducedMotion();
  const { isOn } = useSkyMoves();
  return phoneIsCalm || !isOn;
}
