import type { Location } from '../../models';
import { searchable } from '../shared/refugeView';

export interface PlaceResult { name: string; region: string; refuges: readonly Location[] }

/** Busca per nom de refugi i per municipi, sense mirar accents ni majúscules. */
export function searchRefuges(refuges: readonly Location[], query: string, limit = 20): { places: PlaceResult[]; refuges: Location[] } {
  const needle = searchable(query);
  if (needle.length < 2) return { places: [], refuges: [] };
  const byPlace = new Map<string, Location[]>();
  const found: { refuge: Location; rank: number }[] = [];
  for (const refuge of refuges) {
    for (const place of new Set([refuge.departement, refuge.region])) {
      if (place && searchable(place).includes(needle)) byPlace.set(place, [...(byPlace.get(place) ?? []), refuge]);
    }
    const name = searchable(`${refuge.name} ${refuge.surname ?? ''}`);
    const position = name.indexOf(needle);
    if (position >= 0) found.push({ refuge, rank: position === 0 ? 0 : name[position - 1] === ' ' ? 1 : 2 });
    else if (refuge.departement && searchable(refuge.departement).includes(needle)) found.push({ refuge, rank: 3 });
  }
  found.sort((a, b) => a.rank - b.rank || a.refuge.name.localeCompare(b.refuge.name));
  const places = [...byPlace].map(([name, items]) => ({ name, region: items[0].region && items[0].region !== name ? items[0].region : '', refuges: items }));
  places.sort((a, b) => b.refuges.length - a.refuges.length);
  return { places: places.slice(0, 4), refuges: found.slice(0, limit).map((item) => item.refuge) };
}
