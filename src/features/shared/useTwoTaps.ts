import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

export const READ_MS = 600;
export const ARMED_MS = 4000;

export function useTwoTaps() {
  const [armed, setArmed] = useState<string | null>(null);
  const since = useRef(0);
  const disarm = useCallback(() => setArmed(null), []);
  useEffect(() => {
    if (armed === null) return undefined;
    const timer = setTimeout(disarm, ARMED_MS);
    return () => clearTimeout(timer);
  }, [armed, disarm]);
  useFocusEffect(useCallback(() => disarm, [disarm]));
  const tap = (key: string, prompt: string, action: () => void) => {
    if (armed !== key) {
      since.current = Date.now();
      setArmed(key);
      AccessibilityInfo.announceForAccessibility?.(prompt);
    } else if (Date.now() - since.current >= READ_MS) {
      disarm();
      action();
    }
  };
  return { armed, tap, disarm };
}
