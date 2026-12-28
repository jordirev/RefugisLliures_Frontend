import type { ConditionLevel, RefugeKind } from '../../design-system';
import type { InfoComp, Location, RefugePlace } from '../../models';
import { AMENITIES, conditionOf, kindOf, TYPE_BY_KIND, type AmenityKey } from '../shared/refugeView';
import { linesOf } from '../../utils/lines';

export interface RefugeDraft {
  name: string;
  latitude: string;
  longitude: string;
  region: string;
  departement: string;
  altitude: string;
  places: string;
  kind: RefugeKind;
  condition: ConditionLevel | null;
  amenities: readonly AmenityKey[];
  brokenWall: boolean;
  description: string;
  links: string;
}
export type DraftField = keyof RefugeDraft;
export interface RefugeForm {
  draft: RefugeDraft;
  comment: string;
  approximate: boolean;
  approximateAltitude: boolean;
  unsuggested?: boolean;
  dismissedIds: readonly string[];
}

export const EMPTY_DRAFT: RefugeDraft = {
  name: '', latitude: '', longitude: '', region: '', departement: '', altitude: '', places: '', kind: 'open', condition: null, amenities: [], brokenWall: false, description: '', links: '',
};
export const LIMITS = { name: 100, place: 100, places: 999, description: 3000, comment: 3000, correctionComment: 50, link: 2048 } as const;

const text = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value));

export function draftOf(refuge: Location): RefugeDraft {
  return {
    name: refuge.name,
    latitude: text(refuge.coord.lat),
    longitude: text(refuge.coord.long),
    region: text(refuge.region),
    departement: text(refuge.departement),
    altitude: text(refuge.altitude),
    places: text(refuge.places),
    kind: kindOf(refuge.type),
    condition: conditionOf(refuge),
    amenities: AMENITIES.filter(({ key }) => refuge.info_comp?.[key]).map(({ key }) => key),
    brokenWall: !!refuge.info_comp?.manque_un_mur,
    description: text(refuge.description),
    links: (refuge.links ?? []).join('\n'),
  };
}

const infoOf = ({ amenities, brokenWall }: RefugeDraft) =>
  ({ ...Object.fromEntries(AMENITIES.map(({ key }) => [key, amenities.includes(key) ? 1 : 0])), manque_un_mur: brokenWall ? 1 : 0 }) as unknown as InfoComp;
const numberOf = (value: string) => (value.trim() ? Number(value.trim()) : undefined);

export function refugeOfDraft(draft: RefugeDraft): Location {
  return {
    id: '',
    name: draft.name.trim(),
    coord: { lat: Number(draft.latitude), long: Number(draft.longitude) },
    altitude: numberOf(draft.altitude),
    places: numberOf(draft.places),
    type: TYPE_BY_KIND[draft.kind],
    condition: draft.condition ?? undefined,
    region: draft.region.trim() || undefined,
    departement: draft.departement.trim() || undefined,
    description: draft.description.trim() || undefined,
    links: linesOf(draft.links),
    info_comp: infoOf(draft),
  } as Location;
}

export type PlaceDraft = Pick<RefugeDraft, 'region' | 'departement' | 'altitude'>;
export const placeDraftOf = ({ region, departement, altitude }: RefugePlace): PlaceDraft => ({ region: text(region), departement: text(departement), altitude: text(altitude) });
export const placeOfDraft = ({ region, departement, altitude }: PlaceDraft): RefugePlace => ({ region: region.trim() || undefined, departement: departement.trim() || undefined, altitude: numberOf(altitude) });

const same = (a: RefugeDraft[DraftField], b: RefugeDraft[DraftField]) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((item) => b.includes(item)) : typeof a === 'string' && typeof b === 'string' ? a.trim() === b.trim() : a === b;

export const isChanged = (before: RefugeDraft, after: RefugeDraft, fields: readonly DraftField[]) => fields.some((field) => !same(before[field], after[field]));

export function correctionOf(before: RefugeDraft, after: RefugeDraft): Partial<Location> {
  const full = refugeOfDraft(after);
  const changed = (...fields: DraftField[]) => isChanged(before, after, fields);
  return {
    ...(changed('name') ? { name: full.name } : null),
    ...(changed('latitude', 'longitude') ? { coord: full.coord } : null),
    ...(changed('region') ? { region: full.region ?? null } : null),
    ...(changed('departement') ? { departement: full.departement ?? null } : null),
    ...(changed('altitude') ? { altitude: full.altitude ?? null } : null),
    ...(changed('places') ? { places: full.places ?? null } : null),
    ...(changed('kind') ? { type: full.type } : null),
    ...(changed('description') ? { description: full.description ?? null } : null),
    ...(changed('links') ? { links: full.links } : null),
    ...(changed('amenities', 'brokenWall') ? { info_comp: full.info_comp } : null),
  } as Partial<Location>;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;
export type DraftErrors = Partial<Record<DraftField, string>>;

const COORDINATE = /^-?\d{1,3}\.\d{3,}$/;
const inRange = (value: string, max: number) => COORDINATE.test(value.trim()) && Math.abs(Number(value)) <= max;
export const parseCoordinates = ({ latitude, longitude }: Pick<RefugeDraft, 'latitude' | 'longitude'>) =>
  inRange(latitude, 90) && inRange(longitude, 180) ? { lat: Number(latitude), long: Number(longitude) } : null;

const isAltitude = (value: string) => !value.trim() || (/^\d+$/.test(value.trim()) && Number(value) <= 8800);
export const altitudeError = (altitude: string, t: Translate) => (isAltitude(altitude) ? undefined : t('newRefuge.altitudeError'));

export function draftErrors(draft: RefugeDraft, t: Translate): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = t('newRefuge.nameRequired');
  if (!inRange(draft.latitude, 90)) errors.latitude = t('newRefuge.coordError');
  if (!inRange(draft.longitude, 180)) errors.longitude = t('newRefuge.coordError');
  const altitude = altitudeError(draft.altitude, t);
  if (altitude) errors.altitude = altitude;
  const links = linesOf(draft.links);
  if (links.some((link) => !/^https?:\/\/\S+$/i.test(link) || link.length > LIMITS.link) || new Set(links).size !== links.length) errors.links = t('newRefuge.linksError');
  return errors;
}
export const hasErrors = (errors: DraftErrors, fields?: readonly DraftField[]) => (fields ? fields.some((field) => errors[field]) : Object.keys(errors).length > 0);
