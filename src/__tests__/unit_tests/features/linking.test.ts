jest.mock('@react-navigation/native', () => jest.requireActual('@react-navigation/native'));

import { linking } from '../../../shell/navigation/linking';

const open = (path: string) => linking.getStateFromPath!(path, linking.config as any);
const last = (path: string) => open(path)?.routes.at(-1);

it('els enllaços bons obren la seva pantalla', () => {
  expect(last('proposta/p1')).toMatchObject({ name: 'Proposal', params: { id: 'p1' } });
  expect(last('refugi/aula/visites?date=2026-12-24')).toMatchObject({ name: 'RefugeVisits', params: { id: 'aula', date: '2026-12-24' } });
  expect(open('desats')).toBeDefined();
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
])('%s no s\'obre', (path) => expect(open(path)).toBeUndefined());
