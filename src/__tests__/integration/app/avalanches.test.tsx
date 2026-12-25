/** El perill d'allaus a la fitxa del refugi. Dir que no n'hi ha quan no se sap seria perillós. */
import React from 'react';
import { Linking } from 'react-native';
import { screen, waitFor } from '@testing-library/react-native';
import { renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, WAIT } from '../../testHelpers/actions';
import { AvalancheCard } from '../../../features/refuge/components/AvalancheCard';
import { zoneAt } from '../../../features/shared/avalanches';
import type { AvalancheZone, Location } from '../../../models';
import { avalancheRepository } from '../../../repositories';
import { mapAvalancheZoneFromDTO } from '../../../services/mappers/AvalancheMapper';

isolateTests();
const square = [[0, 42], [1, 42], [1, 43], [0, 43], [0, 42]];
const hole = [[0.4, 42.4], [0.6, 42.4], [0.6, 42.6], [0.4, 42.6], [0.4, 42.4]];
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const zone = (extra: Partial<AvalancheZone> = {}): AvalancheZone => ({
  id: 'ES-CT-PA', name: 'Pallaresa', provider: { name: 'ICGC', url: 'https://bpa.icgc.cat' }, level: 3, byAltitude: { limit: 2000, above: 3, below: 2 }, problems: ['wind_slab'],
  valid_to: inHours(5), bulletin_url: 'https://bpa.icgc.cat/bpa.pdf', geometry: { type: 'Polygon', coordinates: [square, hole] }, ...extra,
});
const show = async (zones: AvalancheZone[], lat = 42.2, long = 0.2) => {
  const list = jest.spyOn(avalancheRepository, 'listZones').mockResolvedValue(zones);
  const Card = () => <AvalancheCard refuge={{ id: 'x', name: 'X', coord: { lat, long } } as Location} />;
  await renderScreen(Card);
  await waitFor(() => expect(list).toHaveBeenCalled(), WAIT);
};

it('ensenya el nivell i en tocar-lo obre el butlletí oficial', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await show([zone()]);
  expect(await seeText(t('avalanche.danger', { level: 3, name: t('avalanche.level.3') }))).toBeTruthy();
  await press('avalanche-bulletin');
  expect(open).toHaveBeenCalledWith('https://bpa.icgc.cat/bpa.pdf');
});

it('sense nivell ni PDF, porta al web del servei', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await show([zone({ level: null, byAltitude: null, bulletin_url: null })]);
  expect(await seeText(t('avalanche.see'))).toBeTruthy();
  await press('avalanche-bulletin');
  expect(open).toHaveBeenCalledWith('https://bpa.icgc.cat');
});

it('fora de totes les zones, ho diu', async () => {
  await show([zone()], 44, 0.2);
  expect(await seeText(t('avalanche.outsideText'))).toBeTruthy();
});

it('un butlletí caducat no és el perill d’avui', async () => {
  await show([zone({ valid_to: inHours(-1) })]);
  expect(screen.queryByTestId('avalanche-bulletin')).toBeNull();
  expect(screen.queryByTestId('avalanche-outside')).toBeNull();
});

it('si no es pot carregar, ho diu i es pot tornar a provar', async () => {
  jest.spyOn(avalancheRepository, 'listZones').mockRejectedValueOnce(new Error('caigut')).mockResolvedValue([zone()]);
  const Card = () => <AvalancheCard refuge={{ id: 'x', name: 'X', coord: { lat: 42.2, long: 0.2 } } as Location} />;
  await renderScreen(Card);
  await press('avalanche-retry');
  expect(await screen.findByTestId('avalanche-bulletin', {}, WAIT)).toBeTruthy();
});

it('troba la zona d’un punt, també amb forats i trossos separats', () => {
  const many = zone({ geometry: { type: 'MultiPolygon', coordinates: [[square, hole], [square.map(([x, y]) => [x + 5, y])]] } });
  expect(zoneAt([many], { lat: 42.2, long: 0.2 })).toBe(many);
  expect(zoneAt([many], { lat: 42.5, long: 5.5 })).toBe(many);
  expect(zoneAt([many], { lat: 42.5, long: 0.5 })).toBeNull();
  expect(zoneAt([many], { lat: 42.5, long: 3 })).toBeNull();
});

it('no es refia d’un nivell que no és de l’escala ni d’un enllaç que no és web', () => {
  const dto = { ...zone(), level: 9, level_above: 4, level_below: 4, altitude_limit: 2000, problems: ['wind_slab', 'ovnis'], bulletin_url: 'intent://x' };
  expect(mapAvalancheZoneFromDTO(dto)).toMatchObject({ level: null, byAltitude: null, problems: ['wind_slab'], bulletin_url: null });
});
