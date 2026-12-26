import { INFO_COMP_KEYS } from '../../models';

type Check = (value: any) => boolean;
const isText: Check = (value) => typeof value === 'string';
const isNumber: Check = (value) => typeof value === 'number' && Number.isFinite(value);
const isWithin = (value: unknown, max: number) => isNumber(value) && Math.abs(value as number) <= max;
const isFlag: Check = (value) => value === 0 || value === 1 || typeof value === 'boolean';
const isObject: Check = (value) => typeof value === 'object' && !Array.isArray(value);

const CHECKS: Record<string, Check> = {
  name: isText, surname: isText, type: isText, region: isText, departement: isText, description: isText,
  altitude: isNumber, places: isNumber, condition: isNumber,
  coord: (value) => isObject(value) && isWithin(value.lat, 90) && isWithin(value.long, 180),
  links: (value) => Array.isArray(value) && value.every(isText),
  info_comp: isObject,
};
const AMENITY_KEYS: ReadonlySet<string> = new Set(INFO_COMP_KEYS);

export function cleanProposalPayload(raw: unknown): { payload: Record<string, any> | null; unreadable: string[] } {
  if (raw === null || raw === undefined) return { payload: null, unreadable: [] };
  if (!isObject(raw)) return { payload: null, unreadable: ['payload'] };
  const payload: Record<string, any> = {};
  const unreadable: string[] = [];
  for (const [key, value] of Object.entries(raw as object)) {
    if (Object.hasOwn(CHECKS, key) && (value === null || CHECKS[key](value))) payload[key] = value;
    else unreadable.push(key);
  }
  if (payload.info_comp) {
    const entries = Object.entries(payload.info_comp);
    const known = entries.filter(([key, value]) => AMENITY_KEYS.has(key) && (value === null || isFlag(value)));
    unreadable.push(...entries.filter((entry) => !known.includes(entry)).map(([key]) => key));
    payload.info_comp = Object.fromEntries(known);
  }
  return { payload, unreadable };
}

export function cleanSnapshot<T extends object>(raw: T): Partial<T> {
  return Object.fromEntries(Object.entries(raw).filter(([key, value]) => !Object.hasOwn(CHECKS, key) || value === null || CHECKS[key](value))) as Partial<T>;
}
