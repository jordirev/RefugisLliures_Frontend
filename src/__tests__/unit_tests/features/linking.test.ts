jest.mock('@react-navigation/native', () => jest.requireActual('@react-navigation/native'));

import { pushRepository } from '../../../repositories';
import { linking } from '../../../shell/navigation/linking';

const open = (path: string) => linking.getStateFromPath!(path, linking.config as any);
const last = (path: string) => open(path)?.routes.at(-1);

it('els enllaços bons obren la seva pantalla', () => {
  expect(last('proposta/p1')).toMatchObject({ name: 'Proposal', params: { id: 'p1' } });
  expect(last('refugi/aula/visites?date=2026-12-24')).toMatchObject({ name: 'RefugeVisits', params: { id: 'aula', date: '2026-12-24' } });
  expect(open('desats')).toBeDefined();
  expect(open('desats?list=visited')).toBeDefined();
  expect(open('reformes?list=mine')).toBeDefined();
  expect(last('refugi/aula?section=photos')).toMatchObject({ params: { section: 'photos' } });
  expect(last('denunciar?target=media&id=refuges%2Faula%2Ff1.webp&refugeId=aula')).toMatchObject({ name: 'Report', params: { target: 'media' } });
  expect(last('refugi/aula/editar/mapa?latitude=42.5&longitude=1')).toMatchObject({ name: 'RefugePoint', params: { latitude: '42.5' } });
  expect(last('refugi/aula/editar')).toMatchObject({ name: 'EditRefuge' });
});

it('el que hi ha darrere del «?» no canvia l\'id de la ruta', () => {
  expect(last('proposta/p1?id=x%2Fapprove')).toMatchObject({ params: { id: 'p1' } });
  expect(last('refugi/aula/visites?id=a&id=b')).toMatchObject({ params: { id: 'aula' } });
});

it.each([
  'proposta/x%2Fapprove%2F%3F/rebutjar',
  'reforma/r1%2F..',
  'refugi/..%2Fusers/visites',
  'refugi/a%3Fb/experiencia',
  'refugi/aula/experiencia?experienceId=e%2F1',
  'refugi/aula/visites?date=dem%C3%A0',
  'refugi/aula/visites?date=2026-02-31',
  // Sense el que la pantalla necessita, petava
  'denunciar',
  'denunciar?target=media&refugeId=aula',
  'denunciar?target=xyz&id=e1&refugeId=aula',
  'refugi/aula/editar/mapa',
  'refugi/aula/editar/mapa?latitude=42.5',
  'refugi/aula/editar/mapa?latitude=nord&longitude=1',
  'refugi/aula/editar/mapa?latitude=42.5&latitude=43&longitude=1',
  'desats?list=xyz',
  'reformes?list=xyz',
  'refugi/aula?section=xyz',
])('%s no s\'obre', (path) => expect(open(path)).toBeUndefined());

it.each([
  ['reforma/r1', 'Renovation', { id: 'r1' }],
  ['refugi/aula?section=doubts', 'Refuge', { id: 'aula', section: 'doubts' }],
  ['proposta/p1', 'Proposal', { id: 'p1' }],
  ['avisos', 'Notices', undefined],
])('la notificació %s obre la seva pantalla', async (path, name, params) => {
  jest.spyOn(pushRepository, 'takeOpened').mockReturnValueOnce({ path });
  expect(await linking.getInitialURL!()).toBe(`refugislliures://${path}`);
  expect(last(path)).toMatchObject(params ? { name, params } : { name });
});

it('amb l\'app oberta, tocar una notificació també hi porta', () => {
  let tap: (opened: { path: string }) => void = () => undefined;
  jest.spyOn(pushRepository, 'onOpened').mockImplementation((listener) => { tap = listener; return () => undefined; });
  const listener = jest.fn();
  linking.subscribe!(listener);
  tap({ path: 'reformes' });
  expect(listener).toHaveBeenCalledWith('refugislliures://reformes');
});
