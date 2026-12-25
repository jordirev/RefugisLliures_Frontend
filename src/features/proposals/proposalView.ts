/** Una proposta explicada: què canvia, com estava i com quedaria. */
import type { ConditionLevel, IconName, ProposalStatusTone } from '../../design-system';
import type { Location, RefugeProposal } from '../../models';
import { formatAltitude, formatCoordinate } from '../../utils/numbers';
import { AMENITIES, kindOf, placeOf, type AmenityKey } from '../shared/refugeView';

type Translate = (key: string, options?: Record<string, unknown>) => string;
export interface Change {
  key: string;
  icon: IconName;
  label: string;
  before: string;
  after: string;
  /** Text llarg: no hi cap de costat. */
  long?: boolean;
  /** Un equipament que hi és o no hi és. */
  toggle?: 'added' | 'removed';
}

export const statusOf = (proposal: RefugeProposal): ProposalStatusTone => proposal.status;

const FIELDS: readonly { key: keyof Location; icon: IconName; long?: boolean }[] = [
  { key: 'name', icon: 'edit' },
  { key: 'surname', icon: 'edit' },
  { key: 'type', icon: 'mountain' },
  { key: 'condition', icon: 'check' },
  { key: 'altitude', icon: 'chevronUp' },
  { key: 'places', icon: 'bed' },
  { key: 'region', icon: 'pin' },
  { key: 'departement', icon: 'map' },
  { key: 'coord', icon: 'locate', long: true },
  { key: 'description', icon: 'list', long: true },
  { key: 'links', icon: 'external', long: true },
];

function valueText(key: keyof Location, data: any, locale: string, t: Translate): string {
  const value = data?.[key];
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) return t('propose.empty');
  if (key === 'type') return t(`kinds.${kindOf(value)}`);
  if (key === 'condition') return t(`conditions.${Math.min(3, Math.max(0, Math.round(Number(value)))) as ConditionLevel}`);
  if (key === 'altitude') return formatAltitude(Number(value), locale);
  if (key === 'coord') return `${formatCoordinate(value.lat)}, ${formatCoordinate(value.long)}`;
  if (key === 'links') return value.join('\n');
  return String(value);
}

const FEATURES: readonly { key: AmenityKey; icon: IconName }[] = [...AMENITIES, { key: 'manque_un_mur', icon: 'brokenWall' }];
const featureLabel = (key: AmenityKey, t: Translate) => (key === 'manque_un_mur' ? t('propose.field.brokenWall') : t(`amenities.${key}`));

/** Canvis d'una correcció, o totes les dades si el refugi és nou. */
export function changesOf(proposal: RefugeProposal, locale: string, t: Translate): Change[] {
  const { payload, refuge_snapshot: before, action } = proposal;
  if (!payload || action === 'delete') return [];
  const changes: Change[] = FIELDS.filter(({ key }) => key in payload && (action === 'update' || (payload[key] !== null && payload[key] !== undefined && payload[key] !== ''))).map(({ key, icon, long }) => ({
    key, icon, long, label: t(`propose.field.${key}`), before: valueText(key, before, locale, t), after: valueText(key, payload, locale, t),
  }));
  const info = payload.info_comp ?? {};
  for (const { key, icon } of FEATURES) {
    if (!(key in info)) continue;
    const had = !!before?.info_comp?.[key];
    const has = !!info[key];
    if (action === 'update' ? had !== has : has) {
      changes.push({ key, icon, label: featureLabel(key, t), before: t(had ? 'propose.yes' : 'propose.no'), after: t(has ? 'propose.yes' : 'propose.no'), toggle: has ? 'added' : 'removed' });
    }
  }
  return changes;
}

/**
 * Dades del refugi que algú ha canviat després que s'enviés la proposta i que aprovar-la desfaria. Dels
 * equipaments se n'envien sempre tots: un que la proposta no toca també tornaria enrere sense que es veiés.
 * La descripció no s'hi mira: el servidor la dona traduïda i sempre semblaria una altra.
 */
export function outdatedFieldsOf({ action, payload, refuge_snapshot: before }: RefugeProposal, current: Location, locale: string, t: Translate): string[] {
  if (action !== 'update' || !payload || !before) return [];
  const fields = FIELDS.filter(({ key }) => {
    if (key === 'description' || !(key in payload)) return false;
    const now = valueText(key, current, locale, t);
    return now !== valueText(key, before, locale, t) && now !== valueText(key, payload, locale, t);
  }).map(({ key }) => t(`propose.field.${key}`));
  const info = payload.info_comp ?? {};
  const features = FEATURES.filter(({ key }) => key in info && !!before.info_comp?.[key] !== !!current.info_comp?.[key] && !!info[key] !== !!current.info_comp?.[key]).map(({ key }) => featureLabel(key, t));
  return [...fields, ...features];
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Una línia que diu de què va, per a la llista: «Places de 20 a 18, i latrines». */
export function summaryOf(proposal: RefugeProposal, locale: string, t: Translate): string {
  if (proposal.action === 'delete') return proposal.comment ?? '';
  if (proposal.action === 'create') {
    const { altitude, departement, region, type } = proposal.payload ?? {};
    const place = region ?? departement;
    if (typeof altitude === 'number' && place) return t('propose.at', { altitude: formatAltitude(altitude, locale), place });
    return place ?? t(`kinds.${kindOf(type)}`);
  }
  const changes = changesOf(proposal, locale, t);
  if (changes.length === 1 && changes[0].toggle) return t(changes[0].toggle === 'added' ? 'propose.adds' : 'propose.removes', { name: changes[0].label });
  const parts = changes.map((change) => ((change.key === 'places' || change.key === 'altitude') && change.before !== t('propose.empty') ? t('propose.fromTo', { label: change.label, from: change.before, to: change.after }) : change.label));
  const texts = parts.map((part, index) => (index ? lower(part) : part));
  if (texts.length < 2) return texts[0] ?? '';
  return t('propose.and', { first: texts.slice(0, -1).join(', '), last: texts.at(-1) });
}

export const nameOf = (proposal: RefugeProposal): string => proposal.refuge_snapshot?.name ?? proposal.payload?.name ?? '';
export const placeOfProposal = (proposal: RefugeProposal) => placeOf(proposal.refuge_snapshot ?? proposal.payload ?? {});
