import { useMemo } from 'react';
import { useAvalancheZones } from '../../hooks/useAvalanchesQuery';
import type { AvalancheZone, Location } from '../../models';

type Ring = readonly number[][];

function inRing(x: number, y: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function zoneAt(zones: readonly AvalancheZone[], { lat, long }: Location['coord']): AvalancheZone | null {
  const covers = ([outline, ...holes]: Ring[]) => inRing(long, lat, outline) && !holes.some((hole) => inRing(long, lat, hole));
  return zones.find(({ geometry }) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).some(covers)) ?? null;
}

export const isCurrent = (zone: AvalancheZone, now = Date.now()) => Date.parse(zone.valid_to) > now;

export function useAvalanches() {
  const { data, isError, refetch } = useAvalancheZones();
  return useMemo(() => {
    const zones = (data ?? []).filter((zone) => isCurrent(zone));
    return { zones, inSeason: zones.length > 0, isError: isError && !data, retry: refetch };
  }, [data, isError, refetch]);
}

export function useAvalancheRisk(refuge: Location) {
  const { zones, inSeason, isError, retry } = useAvalanches();
  const { lat, long } = refuge.coord;
  const zone = useMemo(() => zoneAt(zones, { lat, long }), [zones, lat, long]);
  return { zone, inSeason, isError, retry };
}
