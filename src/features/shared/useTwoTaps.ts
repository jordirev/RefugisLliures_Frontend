import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

export const READ_MS = 600;
export const ARMED_MS = 4000;
export const EXPLAINED_MS = 8000;

export function useTwoTaps() {
  const [armed, setArmed] = useState<string | null>(null);
  const since = useRef(0);
  const lasts = useRef(ARMED_MS);
  const disarm = useCallback(() => setArmed(null), []);
  useEffect(() => {
    if (armed === null) return undefined;
    const timer = setTimeout(disarm, lasts.current);
    return () => clearTimeout(timer);
  }, [armed, disarm]);
  useFocusEffect(useCallback(() => disarm, [disarm]));
  const tap = (key: string, prompt: string, ms = ARMED_MS): boolean => {
    if (armed !== key) {
      since.current = Date.now();
      lasts.current = ms;
      setArmed(key);
      AccessibilityInfo.announceForAccessibility?.(prompt);
      return false;
    }
    const waited = Date.now() - since.current;
    since.current = Date.now();
    if (waited < READ_MS) return false;
    disarm();
    return true;
  };
  return { armed, tap, disarm };
}
