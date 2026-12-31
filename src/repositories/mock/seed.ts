import { Image } from 'react-native';
import type { AvalancheLevel, AvalancheZone, Doubt, Experience, ImageMetadata, InfoComp, Location, MediaReport, ModerationNotice, RefugeProposal, RefugeVisit, Renovation, TextReport, User } from '../../models';
import zones from './avalancheZones.json';
import { addDays, addMonths, toISODate, weekOf } from '../../utils/dates';

export const ME = 'marta';
const today = toISODate(new Date());
const week = weekOf(today);
const nextMonth = addMonths(today.slice(0, 7), 1);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const daysAgo = (days: number) => addDays(today, -days);
const nextYear = Number(today.slice(0, 4)) + 1;

// Al telèfon una imatge del projecte és un número; al web, un objecte amb l'adreça
const asset = (source: number | { uri: string }) => (typeof source === 'object' ? source.uri : Image.resolveAssetSource(source)?.uri ?? '');
const files = {
  ext: asset(require('./media/ext.jpg')),
  extv: asset(require('./media/extv.jpg')),
  fac: asset(require('./media/fac.jpg')),
  mun: asset(require('./media/mun.jpg')),
  int: asset(require('./media/int.jpg')),
  cui: asset(require('./media/cui.jpg')),
  rad: asset(require('./media/rad.jpg')),
};
export type SamplePhoto = keyof typeof files;
export const photo = (name: SamplePhoto, creator: string, uploaded_at: string, extra: Partial<ImageMetadata> = {}): ImageMetadata => ({
  key: `mock/${name}`, url: files[name], creator_uid: creator, uploaded_at, media_type: 'image', ...extra,
});

const user = (uid: string, username: string, created_at = '2025-03-04'): User => ({
  uid, username, language: 'ca', created_at, avatar_metadata: null, num_shared_experiences: 3, num_renovated_refuges: 1,
  favourite_refuges: [], visited_refuges: [], uploaded_photos_keys: [], age_confirmed: true,
});
export const users: User[] = [
  {
    ...user(ME, 'Marta Soler'), num_shared_experiences: 14, num_renovated_refuges: 2,
    favourite_refuges: ['armena', 'aula', 'boutas', 'gnioure', 'clos'],
    visited_refuges: ['armena', 'turguilla', 'boutas'],
    uploaded_photos_keys: Array.from({ length: 61 }, (_, index) => `mock/${index}`),
  },
  user('pau', 'Pau Ferrer'), user('julia', 'Júlia Vidal'), user('nuria', 'Núria Camps'), user('arnau', 'Arnau Riba'), user('quim', 'Quim Pons'),
];

const NO_INFO: InfoComp = { manque_un_mur: false, cheminee: false, poele: false, couvertures: false, latrines: false, bois: false, eau: false, matelas: false, couchage: false, bas_flancs: false, lits: false, mezzanine_etage: false };
const info = (...keys: (keyof InfoComp)[]): InfoComp => ({ ...NO_INFO, ...Object.fromEntries(keys.map((key) => [key, true])) });
const OPEN = 'non gardé';
const SHEPHERD = 'cabane ouverte mais ocupee par le berger l ete';
const CLOSED = 'fermée';
const EMERGENCY = 'emergence';
const refuge = (id: string, name: string, town: string, area: string, lat: number, long: number, altitude: number, places: number, condition: number | undefined, type = OPEN, extra: Partial<Location> = {}): Location => ({
  id, name, region: town, departement: area, coord: { lat, long }, altitude, places, condition, type, info_comp: info('cheminee'), description: '', links: [], images_metadata: [], ...extra,
});

const armenaPhotos = [
  photo('ext', 'pau', '2026-07-12'), photo('int', ME, '2026-12-12', { experience_id: 'e1' }), photo('cui', ME, '2026-12-12', { experience_id: 'e1' }),
  photo('rad', 'julia', '2026-12-02', { renovation_id: 'r5' }), photo('mun', 'pau', '2026-11-01', { experience_id: 'e2' }), photo('extv', 'arnau', '2026-08-03', { taken_at: '2012-08-19T20:27:55+02:00', external_source_url: 'https://www.pyrenees-refuges.com/cabane/cabane-d-en-dela-903' }), photo('fac', 'arnau', '2026-08-02', { media_type: 'image' }),
];

const named: Location[] = [
  refuge('armena', 'Refuge de Armeña', 'Seira', 'Aragó', 42.52408, 0.34708, 1860, 20, 2, OPEN, {
    info_comp: info('cheminee', 'eau', 'bois', 'matelas', 'bas_flancs', 'couchage'), images_metadata: armenaPhotos.filter((item) => item.key !== 'mock/fac').slice(0, 6), emergency_radio: true, last_visit_on: daysAgo(4),
    links: ['https://www.pyrenees-refuges.com/fr/affiche.php?numenr=148'],
    description: 'Refugi de pedra en molt bon estat, amb una taula gran, quatre bancs i catorze matalassos repartits entre l’altell i la planta de dalt. La font és a 70 metres. Hi ha ratolins: guarda bé el menjar a la nit.',
  }),
  refuge('ordizez', 'Cabane d’Es Ordizez', 'Seira', 'Aragó', 42.5392, 0.3205, 1826, 4, 2),
  refuge('lavasar', 'Refuge de Lavasar', 'Bisaurri', 'Aragó', 42.4925, 0.3913, 1928, 6, 1),
  refuge('neis', 'Refugio de los Neis', 'Laspaúles', 'Aragó', 42.5705, 0.3108, 1480, 6, 3),
  refuge('pardines', 'Cabane Pardines', 'Benasque', 'Aragó', 42.6215, 0.3795, 2204, 4, 2, SHEPHERD),
  refuge('peguera', 'Refugio Peguera', 'La Fueva', 'Aragó', 42.4462, 0.2512, 1330, 4, 2),
  refuge('aula', 'Cabane d’Aula', 'Seix', 'Ariège', 42.7727, 1.1068, 1550, 18, 1, OPEN, { info_comp: info('cheminee', 'eau') }),
  refuge('boutas', 'Orri de Boutas', 'Luzenac', 'Ariège', 42.7354, 1.7442, 1585, 10, 2, 'orri', { info_comp: info() }),
  refuge('gnioure', 'Baraquements de Gnioure', 'Siguer', 'Ariège', 42.7003, 1.5205, 1935, 8, undefined),
  refuge('clos', 'Cabane des Clos de Dessus', 'Couflens', 'Ariège', 42.7187, 1.167, 2023, 4, 0, CLOSED),
  refuge('turguilla', 'Cabane de Turguilla', 'Ustou', 'Ariège', 42.7607, 1.2755, 2100, 8, 2),
  refuge('sauzet', 'Cabane de Sauzet', 'Luzenac', 'Ariège', 42.7461, 1.7816, 1341, 4, 3),
  refuge('tabaniere', 'Cabane de Tabaniere', 'Aston', 'Ariège', 42.7312, 1.6605, 1576, 6, 2),
  refuge('ludines', 'Orri des Ludines', 'Aston', 'Ariège', 42.7031, 1.6404, 1600, 4, 1, 'orri'),
  refuge('balledreyt', 'Cabane Balledreyt', 'Aston', 'Ariège', 42.6903, 1.6712, 1600, 5, 1),
  refuge('cebollera', 'Cabane sous Col Cebollera', 'Aston', 'Ariège', 42.6212, 1.7001, 2450, 6, 2, SHEPHERD),
  refuge('gabriel', 'Borde de Gabriel', 'Seix', 'Ariège', 42.8405, 1.2102, 980, 0, 0),
  refuge('clarans', 'Cabane de Clarans', 'Ascou', 'Ariège', 42.7381, 1.9012, 1720, 6, 1),
];

function filler(): Location[] {
  let state = 7;
  const random = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const names = ['Cabane de la Font', 'Refugi del Pla', 'Cabana del Coll', 'Orri de la Serra', 'Cabane du Lac', 'Refugi de la Vall', 'Cabane des Estagnols', 'Cabana de Dalt', 'Refugio del Ibón', 'Cabane de la Jasse'];
  const zones: readonly [string, string, number, number][] = [['Benasque', 'Aragó', 42.62, 0.48], ['Plan', 'Aragó', 42.6, 0.28], ['Luchon', 'Alta Garona', 42.76, 0.58], ['Naut Aran', 'Catalunya', 42.72, 0.95], ['Espot', 'Catalunya', 42.58, 1.08], ['Aston', 'Ariège', 42.71, 1.66], ['Cauterets', 'Alts Pirineus', 42.84, -0.12], ['Setcases', 'Catalunya', 42.39, 2.27]];
  const types = [OPEN, OPEN, OPEN, OPEN, OPEN, SHEPHERD, 'orri', EMERGENCY, CLOSED];
  return Array.from({ length: 126 }, (_, index) => {
    const [municipality, region, lat, long] = pick(zones);
    const type = pick(types);
    return refuge(`f${index}`, `${pick(names)} ${index + 1}`, municipality, region, lat + (random() - 0.5) * 0.36, long + (random() - 0.5) * 0.5, 1100 + Math.round(random() * 1600), Math.round(random() * 16), random() > 0.15 ? Math.floor(random() * 4) : undefined, type, {
      info_comp: info(...(['cheminee', 'eau', 'bois', 'matelas', 'couvertures', 'bas_flancs'] as const).filter(() => random() > 0.5)),
    });
  });
}
export const refuges: Location[] = [...named, ...filler()];

export const visitedOn: Record<string, string> = { armena: '2026-12-12', turguilla: '2026-08-08', boutas: '2025-09-21' };

export const experiences: Experience[] = [
  { id: 'e1', refuge_id: 'armena', creator_uid: ME, modified_at: '2026-12-12', visited_on: '2026-12-12', condition: 2, comment: 'Vam dormir-hi quatre. La xemeneia tira bé i hi havia llenya seca. Porteu sac d’hivern.', images_metadata: armenaPhotos.filter((item) => item.experience_id === 'e1') },
  { id: 'e2', refuge_id: 'armena', creator_uid: 'pau', modified_at: '2026-11-01', visited_on: '2026-11-01', condition: 3, comment: 'Impecable. Algú hi ha deixat dues mantes noves. La font del costat rajava amb força.', images_metadata: armenaPhotos.filter((item) => item.experience_id === 'e2') },
  { id: 'e3', refuge_id: 'armena', creator_uid: 'julia', modified_at: '2026-10-18', visited_on: '2026-10-18', condition: 1, comment: 'Una finestra no tanca del tot. Amb cinta aïllant s’aguanta.', images_metadata: [] },
  ...[3, 3, 3, 2, 2, 2, 2, 2, 1].map((condition, index): Experience => ({ id: `e${index + 4}`, refuge_id: 'armena', creator_uid: ['arnau', 'nuria', 'quim'][index % 3], modified_at: `2026-0${9 - index}-12`, visited_on: `2026-0${9 - index}-12`, condition, comment: 'Tot en ordre. Hem deixat llenya per a qui vingui.', images_metadata: [] })),
];

export const doubts: Doubt[] = [
  { id: 'd1', refuge_id: 'armena', creator_uid: 'arnau', message: 'Algú sap si la font raja ara a l’hivern?', created_at: hoursAgo(50), answers_count: 2, answers: [
    { id: 'a1', creator_uid: 'pau', message: 'Al novembre sí. Amb fred fort es glaça, porteu fogonet per fondre neu.', created_at: hoursAgo(26) },
    { id: 'a2', creator_uid: ME, message: 'Dissabte estava glaçada.', created_at: hoursAgo(20) },
  ] },
  { id: 'd2', refuge_id: 'armena', creator_uid: 'nuria', message: 'S’hi pot arribar amb raquetes o calen grampons?', created_at: daysAgo(9), answers_count: 0, answers: [] },
  { id: 'd3', refuge_id: 'armena', creator_uid: 'julia', message: 'Hi ha cobertura a prop de la cabana?', created_at: daysAgo(21), answers_count: 1, answers: [
    { id: 'a3', creator_uid: 'pau', message: 'Dins no. Pujant cinc minuts cap al coll, una mica.', created_at: daysAgo(20) },
  ] },
];

const visit = (date: string, total: number, mine = 0): RefugeVisit => ({ refuge_id: 'armena', date, total_visitors: total, is_visitor: mine > 0, num_visitors: mine });
export const visits: RefugeVisit[] = [
  visit(week[2], 4), visit(week[4], 7), visit(week[5], 20), visit(week[6], 12),
  ...([[9, 5], [16, 6], [17, 20], [23, 14], [30, 11]] as const).map(([day, total]) => visit(`${nextMonth}-${String(day).padStart(2, '0')}`, total)),
].filter((item) => item.date >= today);

export const renovations: Renovation[] = [
  { id: 'r1', creator_uid: 'pau', refuge_id: 'aula', ini_date: `${nextYear}-01-23`, fin_date: `${nextYear}-01-24`, description: 'Canviar quatre taulons del sostre que deixen passar aigua i segellar la finestra del nord. Sortim dissabte a les 8 del pàrquing i dormim al refugi.', materials_needed: 'Martell i guants\nSac de dormir i menjar per a dos dies\nLa fusta i els claus els porta l’organitzador', group_link: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv', participants_uids: ['julia', 'nuria', 'arnau', 'quim'] },
  { id: 'r2', creator_uid: 'julia', refuge_id: 'turguilla', ini_date: `${nextYear}-03-06`, fin_date: `${nextYear}-03-06`, description: 'Netejar la xemeneia i portar llenya per a la primavera.', materials_needed: 'Guants de feina', group_link: 'https://t.me/+turguilla', participants_uids: ['pau', 'nuria'] },
  { id: 'r3', creator_uid: 'arnau', refuge_id: 'boutas', ini_date: `${nextYear}-05-01`, fin_date: `${nextYear}-05-03`, description: 'Refer el mur de pedra seca que va caure amb les pluges.', materials_needed: '', group_link: 'https://t.me/+boutas', participants_uids: ['pau', 'nuria', 'julia', 'quim'] },
  { id: 'r4', creator_uid: ME, refuge_id: 'sauzet', ini_date: `${nextYear}-06-19`, fin_date: `${nextYear}-06-20`, description: 'Pintar portes i finestres i netejar l’entorn.', materials_needed: 'Pinzells i roba vella\nBosses per a la brossa', group_link: 'https://chat.whatsapp.com/SauzetSauzetSauzetSau', participants_uids: ['nuria', 'arnau'] },
  { id: 'r5', creator_uid: ME, refuge_id: 'armena', ini_date: daysAgo(41), fin_date: daysAgo(40), description: 'Canviar la porta i untar les frontisses.', materials_needed: 'Tornavís', group_link: 'https://t.me/+armena', participants_uids: ['pau', 'julia'] },
  { id: 'r6', creator_uid: 'quim', refuge_id: 'gabriel', ini_date: daysAgo(200), fin_date: daysAgo(200), description: 'Netejar la font i el camí d’accés.', materials_needed: null, group_link: 'https://t.me/+gabriel', participants_uids: [ME, 'nuria'] },
  { id: 'r7', creator_uid: 'julia', refuge_id: 'armena', ini_date: daysAgo(-9), fin_date: daysAgo(-10), description: 'Arreglar la porta i tapar les goteres del sostre.', materials_needed: 'Guants de feina', group_link: 'https://t.me/+armena', participants_uids: ['pau'] },
  { id: 'r8', creator_uid: ME, refuge_id: 'clarans', ini_date: daysAgo(1), fin_date: daysAgo(-1), description: 'Refer els llits i greixar l’estufa.', materials_needed: 'Guants de feina', group_link: 'https://chat.whatsapp.com/ClaransClaransClarans', participants_uids: ['julia', 'pau', 'nuria'] },
];

const byId = (id: string) => refuges.find((item) => item.id === id)!;
const proposal = (id: string, action: RefugeProposal['action'], creator: string, date: string, status: RefugeProposal['status'], refugeId: string | null, payload: any, comment: string, rejection_reason: string | null = null): RefugeProposal => ({
  id, action, creator_uid: creator, created_at: date, status, refuge_id: refugeId, refuge_snapshot: refugeId ? byId(refugeId) : null, payload, comment, reviewer_uid: null, reviewed_at: null, rejection_reason,
});
const armenaChange = { places: 18, info_comp: { latrines: 1 } };
export const proposals: RefugeProposal[] = [
  proposal('p1', 'update', ME, daysAgo(3), 'pending', 'armena', armenaChange, 'Hi ha una latrina nova des de l’octubre. Hem comptat 18 places.'),
  proposal('p2', 'create', ME, daysAgo(21), 'rejected', null, { name: 'Orri de la Coma', coord: { lat: 42.61, long: 1.51 }, type: 'orri' }, 'És a la dreta del camí.', 'Ja existia amb un altre nom'),
  proposal('p3', 'update', ME, daysAgo(39), 'approved', 'aula', { info_comp: { eau: 1 } }, 'Hi ha una font a cinc minuts.'),
  { ...proposal('p8', 'create', ME, daysAgo(1), 'to_check', null, { name: 'Cabana del Clot', coord: { lat: 42.52041, long: 0.36012 }, altitude: 1912, places: 4, region: 'Seira', departement: 'Aragó', type: OPEN, info_comp: { bois: 1 } }, 'La vam trobar baixant del coll.'), fields_to_check: ['region', 'departement', 'altitude'] },
  proposal('p4', 'update', 'pau', daysAgo(3), 'pending', 'armena', armenaChange, 'Hi ha una latrina nova des de l’octubre. Hem comptat 18 places.'),
  proposal('p5', 'create', 'nuria', daysAgo(4), 'pending', null, { name: 'Cabana de la Colladeta', coord: { lat: 42.51578, long: 0.35481 }, altitude: 1855, places: 6, region: 'Seira', departement: 'Aragó', type: OPEN, condition: 1, info_comp: { cheminee: 1, eau: 1 }, description: 'Cabana petita de pedra amb una taula i lloc per a sis persones.' }, 'Hi vaig dormir a l’octubre.'),
  proposal('p6', 'delete', 'arnau', daysAgo(8), 'pending', 'gabriel', null, 'És una casa particular, i els propietaris demanen que no s’hi vagi.'),
  proposal('p7', 'update', 'julia', daysAgo(11), 'pending', 'clarans', { description: 'Cabana de fusta amb una estufa petita i sis llocs per dormir.' }, 'La descripció era d’una altra cabana.'),
];

export const reports: MediaReport[] = [
  { id: 'm1', refuge_id: 'turguilla', media_key: 'mock/fac', reason: 'misleading_irrelevant', status: 'pending', media_creator_uid: 'quim', reporter_uid: 'pau', reports_count: 2, created_at: hoursAgo(3), details: 'És el Refuge de Armeña.', media: photo('fac', 'quim', '2026-12-18') },
  { id: 'm2', refuge_id: 'aula', media_key: 'mock/cui', reason: 'misleading_irrelevant', status: 'pending', media_creator_uid: 'nuria', reporter_uid: 'julia', reports_count: 1, created_at: hoursAgo(27), media: photo('cui', 'nuria', '2026-12-15') },
];
export const textReports: (TextReport & { mine?: boolean })[] = [
  { id: 't1', content_type: 'experience', content_id: 'e3', text: 'Una finestra no tanca del tot. Compreu les meves cintes a barat.example!', current_text: 'Una finestra no tanca del tot. Amb cinta aïllant s’aguanta.', refuge_id: 'armena', refuge_name: 'Refuge de Armeña', content_creator_uid: 'julia', reason: 'fraud_scam_spam', details: 'Fa publicitat.', status: 'pending', priority: 'normal', created_at: hoursAgo(5) },
  { id: 't2', content_type: 'experience', content_id: 'e3', text: 'Una finestra no tanca del tot. Compreu les meves cintes a barat.example!', current_text: 'Una finestra no tanca del tot. Amb cinta aïllant s’aguanta.', refuge_id: 'armena', refuge_name: 'Refuge de Armeña', content_creator_uid: 'julia', reason: 'fraud_scam_spam', details: null, status: 'pending', priority: 'normal', created_at: hoursAgo(9) },
  { id: 't3', content_type: 'doubt', content_id: 'd2', text: 'S’hi pot arribar amb raquetes o calen grampons?', current_text: 'S’hi pot arribar amb raquetes o calen grampons?', refuge_id: 'armena', refuge_name: 'Refuge de Armeña', content_creator_uid: 'nuria', reason: 'misleading_irrelevant', details: null, status: 'pending', priority: 'normal', created_at: hoursAgo(30) },
];
export const notices: ModerationNotice[] = [
  { id: 'n1', type: 'media_removed', media_key: 'mock/fac', refuge_id: 'turguilla', action: 'remove_and_strike', reason: 'misleading_irrelevant', statement: 'No mostra aquest refugi. És el Refuge de Armeña.', strikes: 1, created_at: daysAgo(5) },
];

/** Zones reals (EAWS, CC0) simplificades, amb el butlletí del 25/12/2026. D'Aragó no en podem ensenyar el nivell. */
export const avalancheZones: AvalancheZone[] = zones.map(({ id, name, provider, level, high, low, pdf, polys }) => ({
  id, name, provider: { name: provider[0], url: provider[1] }, level: level as AvalancheLevel | null, bulletin_url: pdf,
  byAltitude: high && low && high !== low ? { limit: 2000, above: high as AvalancheLevel, below: low as AvalancheLevel } : null,
  problems: level && level > 1 ? ['wind_slab', 'persistent_weak_layers'] : [],
  valid_to: new Date(Date.now() + 12 * 3_600_000).toISOString(),
  geometry: { type: 'MultiPolygon', coordinates: polys },
}));
