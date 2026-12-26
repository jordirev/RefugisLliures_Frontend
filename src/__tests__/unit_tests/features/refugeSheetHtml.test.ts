/** El full del refugi en PDF: què hi surt, què s'amaga i que ningú hi pugui colar codi. */
import { createInstance } from 'i18next';
import ca from '../../../i18n/locales/ca.json';
import { degreesOf, refugeSheetHtml, type RefugeSheet } from '../../../features/refuge/pdf/refugeSheetHtml';
import type { Experience, ImageMetadata, Location } from '../../../models';

const i18n = createInstance();
void i18n.init({ lng: 'ca', resources: { ca: { translation: ca } }, interpolation: { escapeValue: false }, initAsync: false });
const photo = (key: string): ImageMetadata => ({ key, url: key, uploaded_at: '2026-10-12T10:00:00Z', creator_uid: 'marta' });
const refuge = {
  id: 'x', name: 'Cabana <de> Pau', type: 'orri', region: 'Dorres', departement: 'Cerdanya', altitude: 2435, places: 2, condition: 2, last_visit_on: '2026-10-12',
  description: 'Primer.\n\nSegon & darrer.', coord: { lat: 42.54495, long: 1.93026 }, info_comp: { cheminee: 1, eau: 0 },
} as unknown as Location;
const sheet: RefugeSheet = {
  refuge, doubts: [], experiences: [], photos: [], photoCount: 0, names: { marta: 'Marta S.' }, today: '2026-12-25',
  images: { cover: 'cover.jpg', logo: 'logo.png', tiles: [] }, fonts: { 400: '', 500: '', 600: '', 700: '' },
};
const html = (changes: Partial<RefugeSheet> = {}) => refugeSheetHtml({ ...sheet, ...changes }, i18n.t, 'ca');

it('hi surten les dades del refugi, cada una amb el seu nom', () => {
  const page = html();
  for (const text of ['2.435 m', 'Bé', 'Dorres, Cerdanya', '12 d’octubre de 2026', 'Xemeneia', 'No hi ha: aigua a prop.', '42.54495', '<p class="p">Primer.</p><p class="p">Segon &amp; darrer.</p>', 'Dades del 25 de desembre de 2026.']) expect(page).toContain(text);
});

it('el que ha escrit la gent no pot posar-hi codi', () => {
  const nasty = '<img src=x onerror=alert(1)>';
  const experience = { id: 'e', refuge_id: 'x', creator_uid: 'marta', modified_at: '2026-10-12T10:00:00Z', comment: nasty } as Experience;
  const page = html({ experiences: [experience], refuge: { ...refuge, name: '</style><script>', description: nasty }, names: { marta: nasty } });
  expect(page).not.toContain('<img src=x');
  expect(page).not.toContain('<script');
  expect(page.match(/<\/style>/g)).toHaveLength(1);
});

it('el que no se sap no hi surt: ni estat, ni mapa, ni apartats buits', () => {
  const page = html({ refuge: { id: 'x', name: 'Cabana', coord: refuge.coord, type: 'orri' } as Location });
  expect(page).not.toContain('class="facts"');
  expect(page).not.toContain('class="map"');
  expect(page).toContain('Encara no se sap què hi ha a dins.');
  for (const title of ['Descripció', 'Fotos', 'Experiències', 'Dubtes']) expect(page).not.toContain(`<h2>${title}</h2>`);
});

it('diu quantes fotos en queden fora i de qui és cada una', () => {
  const page = html({ photos: [{ src: 'a.jpg', media: photo('a') }], photoCount: 23 });
  expect(page).toContain('Marta S., octubre de 2026');
  expect(page).toContain('Les 1 més noves de 23.');
  expect(html({ photos: [{ src: 'a.jpg', media: photo('a') }], photoCount: 1 })).not.toContain('més noves');
});

it('una foto importada porta la data en què es va fer i la web d’on ve, no qui la va pujar ni quan', () => {
  const media = { ...photo('a'), taken_at: '2012-08-19T20:27:58+02:00', external_source_url: 'https://www.pyrenees-refuges.com/cabane/cabane-d-en-dela-903' };
  expect(html({ photos: [{ src: 'a.jpg', media }], photoCount: 1 })).toContain('<figcaption>Pyrénées Refuges, agost de 2012</figcaption>');
});

it('els graus, minuts i segons no arriben mai a 60', () => {
  expect(degreesOf({ lat: 42.54495, long: 1.93026 }, 'ca')).toBe('42° 32′ 41,8″ N, 1° 55′ 48,9″ E');
  expect(degreesOf({ lat: 42.999999, long: -0.5 }, 'en')).toBe('43° 0′ 0.0″ N, 0° 30′ 0.0″ W');
});
