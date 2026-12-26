import type { Location } from '../../models';
import type { UserCoordinates } from '../../repositories';
import { distanceKm } from '../shared/refugeView';

export type SortBy = 'distance' | 'name' | 'altitude' | 'condition' | 'places';

const MEASURES: Partial<Record<SortBy, (refuge: Location) => number | null | undefined>> = {
  altitude: (refuge) => refuge.altitude,
  condition: (refuge) => refuge.condition,
  places: (refuge) => refuge.places,
};
export const canReverse = (sort: SortBy) => !!MEASURES[sort];

const byName = new Intl.Collator();
export const rankNames = (refuges: readonly Location[]): ReadonlyMap<string, number> =>
  new Map([...refuges].sort((a, b) => byName.compare(a.name, b.name)).map((refuge, rank) => [refuge.id, rank]));

export function createSorter(refuges: readonly Location[], names: ReadonlyMap<string, number>) {
  const done = new Map<string, readonly Location[]>();
  const nameOf = (refuge: Location) => names.get(refuge.id) ?? 0;
  const sort = (by: SortBy, reversed: boolean, from: UserCoordinates | null) => {
    const measure = by === 'distance' && from ? (refuge: Location) => -distanceKm(from, refuge.coord) : MEASURES[by];
    const values = new Map(refuges.map((refuge) => [refuge.id, measure?.(refuge) ?? null]));
    return [...refuges].sort((a, b) => {
      const [first, second] = [values.get(a.id)!, values.get(b.id)!];
      if (first === second) return nameOf(a) - nameOf(b);
      if (first === null || second === null) return first === null ? 1 : -1;
      return reversed ? first - second : second - first;
    });
  };
  return (by: SortBy, reversed = false, from: UserCoordinates | null = null) => {
    const key = by === 'distance' ? `${by} ${from?.latitude} ${from?.longitude}` : `${by} ${reversed}`;
    const known = done.get(key);
    if (known) return known;
    const sorted = sort(by, reversed, from);
    done.set(key, sorted);
    return sorted;
  };
}
