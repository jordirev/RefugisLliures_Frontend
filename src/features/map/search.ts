import type { Location } from '../../models';
import { searchable } from '../shared/refugeView';
import aliases from './aliases.json';

/** `region` és la zona gran on és el lloc. */
export interface PlaceResult { name: string; region: string; refuges: readonly Location[] }

/**
 * L'altre nom amb què es coneix el refugi. No s'ensenya: només serveix per trobar-lo. El servidor no l'envia, i preguntar-l'hi
 * a cada cerca gastaria el límit de la llista sencera (10 peticions, i una més cada 3 minuts).
 */
const aliasOf = ({ coord, surname }: Location) =>
  surname ?? (aliases as Record<string, string>)[`${coord?.lat.toFixed(4)},${coord?.long.toFixed(4)}`] ?? '';

/** Preparar els noms de tots els refugis a cada lletra que s'escriu seria car: es guarda el de cadascun. */
const names = new WeakMap<Location, string>();
function namesOf(refuge: Location): string {
  let text = names.get(refuge);
  if (text === undefined) names.set(refuge, text = searchable(`${refuge.name} ${aliasOf(refuge)}`));
  return text;
}

/** Els noms de lloc es repeteixen en molts refugis. */
const places = new Map<string, string>();
function searchablePlace(place: string): string {
  let text = places.get(place);
  if (text === undefined) places.set(place, text = searchable(place));
  return text;
}

/** Busca pel nom del refugi, per l'altre nom que té i pel municipi, sense mirar accents ni majúscules. */
export function searchRefuges(refuges: readonly Location[], query: string, limit = 20): { places: PlaceResult[]; refuges: Location[] } {
  const needle = searchable(query);
  if (needle.length < 2) return { places: [], refuges: [] };
  const byPlace = new Map<string, Location[]>();
  const found: { refuge: Location; rank: number }[] = [];
  for (const refuge of refuges) {
    for (const place of new Set([refuge.region, refuge.departement])) {
      if (!place || !searchablePlace(place).includes(needle)) continue;
      const items = byPlace.get(place);
      if (items) items.push(refuge);
      else byPlace.set(place, [refuge]);
    }
    const name = namesOf(refuge);
    const position = name.indexOf(needle);
    if (position >= 0) found.push({ refuge, rank: position === 0 ? 0 : name[position - 1] === ' ' ? 1 : 2 });
    else if (refuge.region && searchablePlace(refuge.region).includes(needle)) found.push({ refuge, rank: 3 });
  }
  found.sort((a, b) => a.rank - b.rank || a.refuge.name.localeCompare(b.refuge.name));
  const matches = [...byPlace].map(([name, items]) => ({ name, region: items[0].departement && items[0].departement !== name ? items[0].departement : '', refuges: items }));
  matches.sort((a, b) => b.refuges.length - a.refuges.length);
  return { places: matches.slice(0, 4), refuges: found.slice(0, limit).map((item) => item.refuge) };
}
