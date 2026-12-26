import { useEffect, useState } from 'react';
import { duration } from '../tokens';

export function useDelayed(active: boolean, delay: number = duration.spinnerDelay): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setPassed(true), delay);
    return () => {
      clearTimeout(timer);
      setPassed(false);
    };
  }, [active, delay]);
  return active && passed;
}
