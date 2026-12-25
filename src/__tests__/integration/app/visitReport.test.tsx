/** «Ja hi he estat»: un sol formulari que al servidor són la visita, la ressenya i la correcció de la fitxa. */
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, type, WAIT } from '../../testHelpers/actions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Keyboard } from 'react-native';
import { waitFor } from '@testing-library/react-native';
import { RefugeScreen, VisitReportScreen } from '../../../features/refuge';
import * as connectivity from '../../../features/shared/useConnectivity';
import * as outbox from '../../../features/shared/outbox';
import { experienceRepository, proposalRepository, userRepository } from '../../../repositories';
import { toISODate } from '../../../utils/dates';

isolateTests();
const today = () => toISODate(new Date());
const spies = () => ({ add: jest.spyOn(userRepository, 'addVisited'), create: jest.spyOn(experienceRepository, 'create'), propose: jest.spyOn(proposalRepository, 'proposeUpdate') });
const open = () => renderScreen(VisitReportScreen, { refugeId: 'aula' });
const review = async () => { await press('condition-2'); await type('visit-comment', 'Tot en ordre.'); };
/** El picador és plegat: primer s'obre. */
const toggleAmenity = async (key: string) => { await press('visit-inside'); await press(`amenity-${key}`); };

it('hi porta el botó de la fitxa', async () => {
  await renderScreen(RefugeScreen, { id: 'aula' });
  await press('refuge-been');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('VisitReport', { refugeId: 'aula' });
});

it('només amb el dia n\'hi ha prou: es desa la visita i res més', async () => {
  const { add, create, propose } = spies();
  await open();
  expect(await seeText(t('visitReport.save'))).toBeTruthy();
  await press('visit-send');
  await waitFor(() => expect(add).toHaveBeenCalledWith('marta', 'aula', today()), WAIT);
  expect(await seeText(t('visitReport.done'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  expect(propose).not.toHaveBeenCalled();
  expect(mockNavigation.popTo).toHaveBeenCalledWith('Refuge', { id: 'aula', section: 'info' });
});

it('una ressenya a mitges no s\'envia: demana el que hi falta', async () => {
  const { add, create } = spies();
  await open();
  await press('condition-2');
  await press('visit-send');
  expect(await seeText(t('experience.form.commentRequired'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  expect(add).not.toHaveBeenCalled();
});

it('ressenya i canvis de la fitxa s\'envien per separat, i del refugi només el que ha canviat', async () => {
  const { create, propose } = spies();
  await open();
  await review();
  await toggleAmenity('cheminee');
  expect(await seeText(t('visitReport.reviewed'))).toBeTruthy();
  await press('visit-send');
  await waitFor(() => expect(propose).toHaveBeenCalled(), WAIT);
  expect(create.mock.calls[0][0]).toMatchObject({ refuge_id: 'aula', condition: 2, comment: 'Tot en ordre.', visited_on: today() });
  expect(propose.mock.calls[0][0]).toBe('aula');
  expect(Object.keys(propose.mock.calls[0][1])).toEqual(['info_comp']);
  expect(propose.mock.calls[0][2]).toContain('Tot en ordre.');
  await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Refuge', { id: 'aula', section: 'experiences' }), WAIT);
});

it('si només falla la correcció, tornar-ho a provar no repeteix la ressenya', async () => {
  const { add, create, propose } = spies();
  propose.mockRejectedValueOnce(new Error('servidor'));
  await open();
  await review();
  await toggleAmenity('cheminee');
  await press('visit-send');
  expect(await seeText(t('visitReport.partly'))).toBeTruthy();
  await press('visit-send');
  await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalled(), WAIT);
  expect(propose).toHaveBeenCalledTimes(2);
  expect(create).toHaveBeenCalledTimes(1);
  expect(add).toHaveBeenCalledTimes(1);
});

it('sense cobertura es desa tot per enviar-ho després', async () => {
  await AsyncStorage.removeItem('@refugis_outbox');
  jest.spyOn(connectivity, 'useIsOffline').mockReturnValue(true);
  jest.spyOn(outbox, 'isOffline').mockResolvedValue(true);
  const { add, create, propose } = spies();
  await open();
  await review();
  await toggleAmenity('cheminee');
  await press('visit-send');
  expect(await seeText(t('state.queued'))).toBeTruthy();
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('@refugis_outbox')) ?? '[]').map((entry: any) => entry.job.kind).sort()).toEqual(['correction', 'experience', 'visited']), WAIT);
  [add, create, propose].forEach((spy) => expect(spy).not.toHaveBeenCalled());
});

it('obrir el calendari o un desplegable tanca el teclat', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await open();
  await press('visit-date');
  expect(dismiss).toHaveBeenCalledTimes(1);
  await press('visit-inside');
  expect(dismiss).toHaveBeenCalledTimes(2);
});
