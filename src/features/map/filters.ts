import type { ConditionLevel, RefugeKind } from '../../design-system';
import type { Location } from '../../models';
import { conditionOf, KINDS, kindOf, type AmenityKey } from '../shared/refugeView';

export const ALTITUDE_LIMITS = [0, 3200] as const;
export const PLACES_LIMITS = [0, 20] as const;

export interface RefugeFilters {
  /** Municipi o regió triats a la cerca. */
  place: string | null;
  /** Tipus i estats que es volen veure. Cap de marcat vol dir tots. */
  kinds: readonly RefugeKind[];
  conditions: readonly ConditionLevel[];
  altitude: readonly [number, number];
  places: readonly [number, number];
  amenities: readonly AmenityKey[];
}
export const NO_FILTERS: RefugeFilters = { place: null, kinds: [], conditions: [], altitude: ALTITUDE_LIMITS, places: PLACES_LIMITS, amenities: [] };

/** L'últim valor del control vol dir «o més»: no talla per dalt. */
function inRange(value: number | null | undefined, [from, to]: readonly [number, number], [min, max]: readonly [number, number]) {
  if (from === min && to === max) return true;
  if (typeof value !== 'number') return false;
  return value >= from && (to === max || value <= to);
}

export function matches(refuge: Location, filters: RefugeFilters): boolean {
  if (filters.kinds.length && !filters.kinds.includes(kindOf(refuge.type))) return false;
  if (filters.place && refuge.departement !== filters.place && refuge.region !== filters.place) return false;
  if (filters.conditions.length) {
    const condition = conditionOf(refuge);
    if (condition === null || !filters.conditions.includes(condition)) return false;
  }
  if (!inRange(refuge.altitude, filters.altitude, ALTITUDE_LIMITS) || !inRange(refuge.places, filters.places, PLACES_LIMITS)) return false;
  return filters.amenities.every((key) => refuge.info_comp?.[key]);
}
export const filterRefuges = (refuges: readonly Location[], filters: RefugeFilters) => refuges.filter((refuge) => matches(refuge, filters));

/** Un filtre actiu: com es diu i com queden els filtres sense ell. */
export interface ActiveFilter {
  id: string;
  kind: 'place' | 'kinds' | 'conditions' | 'altitude' | 'places' | 'amenity';
  without: RefugeFilters;
  amenity?: AmenityKey;
}

export function activeFilters(filters: RefugeFilters): ActiveFilter[] {
  const active: ActiveFilter[] = [];
  if (filters.place) active.push({ id: 'place', kind: 'place', without: { ...filters, place: null } });
  // Marcar-los tots és el mateix que no marcar-ne cap
  if (filters.kinds.length && filters.kinds.length < KINDS.length) active.push({ id: 'kinds', kind: 'kinds', without: { ...filters, kinds: [] } });
  if (filters.conditions.length) active.push({ id: 'conditions', kind: 'conditions', without: { ...filters, conditions: [] } });
  filters.amenities.forEach((amenity) =>
    active.push({ id: amenity, kind: 'amenity', amenity, without: { ...filters, amenities: filters.amenities.filter((key) => key !== amenity) } }),
  );
  if (filters.altitude[0] !== ALTITUDE_LIMITS[0] || filters.altitude[1] !== ALTITUDE_LIMITS[1]) active.push({ id: 'altitude', kind: 'altitude', without: { ...filters, altitude: ALTITUDE_LIMITS } });
  if (filters.places[0] !== PLACES_LIMITS[0] || filters.places[1] !== PLACES_LIMITS[1]) active.push({ id: 'places', kind: 'places', without: { ...filters, places: PLACES_LIMITS } });
  return active;
}

/** Quin filtre convé treure quan no en surt cap: el que en deixa veure més. */
export function suggestRemoval(refuges: readonly Location[], filters: RefugeFilters): { filter: ActiveFilter; count: number } | null {
  const options = activeFilters(filters)
    .map((filter) => ({ filter, count: filterRefuges(refuges, filter.without).length }))
    .sort((a, b) => b.count - a.count);
  return options[0]?.count > 0 ? options[0] : null;
}
