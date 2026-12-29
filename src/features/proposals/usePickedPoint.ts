import { useEffect } from 'react';
import type { RefugeDraft } from './refugeDraft';

type Point = Pick<RefugeDraft, 'latitude' | 'longitude'>;

export function usePickedPoint(picked: Partial<Point>, onPick: (point: Point) => void) {
  // Cada cop que es torna del mapa els paràmetres són un objecte nou, encara que el punt sigui el mateix
  useEffect(() => {
    const { latitude, longitude } = picked;
    if (latitude && longitude) onPick({ latitude, longitude });
  }, [picked]);
}
