/**
 * Les dades d'una proposta les escriu qualsevol: abans d'ensenyar-les es comprova que cada camp sigui del
 * tipus que toca. El que no ho és s'aparta i s'apunta, perquè qui la revisa sàpiga que no ho veu tot.
 */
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
const AMENITY_KEYS = new Set(['manque_un_mur', 'cheminee', 'poele', 'couvertures', 'latrines', 'bois', 'eau', 'matelas', 'couchage', 'bas_flancs', 'lits', 'mezzanine_etage']);

/** `null` vol dir «esborra-ho», i es conserva. */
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

/** El refugi tal com era: es treu el que no encaixi i la resta es conserva. */
export function cleanSnapshot<T extends object>(raw: T): Partial<T> {
  return Object.fromEntries(Object.entries(raw).filter(([key, value]) => !Object.hasOwn(CHECKS, key) || value === null || CHECKS[key](value))) as Partial<T>;
}
