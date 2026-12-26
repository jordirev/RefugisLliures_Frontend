import { useMemo } from 'react';
import { useAvalancheZones } from '../../hooks/useAvalanchesQuery';
import type { AvalancheZone, Location } from '../../models';

type Ring = readonly number[][];

/** Si un punt cau dins d'un contorn (nombre de costats que talla una línia cap a la dreta). */
function inRing(x: number, y: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Zona del butlletí on cau un punt. Els forats del contorn no en formen part. */
export function zoneAt(zones: readonly AvalancheZone[], { lat, long }: Location['coord']): AvalancheZone | null {
  const covers = ([outline, ...holes]: Ring[]) => inRing(long, lat, outline) && !holes.some((hole) => inRing(long, lat, hole));
  return zones.find(({ geometry }) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).some(covers)) ?? null;
}

/** Un butlletí caducat no diu res d'avui. */
export const isCurrent = (zone: AvalancheZone, now = Date.now()) => Date.parse(zone.valid_to) > now;

/** Façana dels butlletins d'allaus. `inSeason` és fals quan no n'hi ha cap de vigent: aleshores no se n'ensenya res. */
export function useAvalanches() {
  const { data, isError, refetch } = useAvalancheZones();
  return useMemo(() => {
    const zones = (data ?? []).filter((zone) => isCurrent(zone));
    return { zones, inSeason: zones.length > 0, isError: isError && !data, retry: refetch };
  }, [data, isError, refetch]);
}

/** Butlletí de la zona d'un refugi. `null` si el refugi queda fora de totes. */
export function useAvalancheRisk(refuge: Location) {
  const { zones, inSeason, isError, retry } = useAvalanches();
  const { lat, long } = refuge.coord;
  const zone = useMemo(() => zoneAt(zones, { lat, long }), [zones, lat, long]);
  return { zone, inSeason, isError, retry };
}
