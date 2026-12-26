/** «Ja hi he estat»: cinc passos que al servidor són la visita, la ressenya i la correcció de la fitxa. */
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, type, WAIT } from '../../testHelpers/actions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { screen, waitFor } from '@testing-library/react-native';
import { RefugeScreen, VisitReportScreen } from '../../../features/refuge';
import * as connectivity from '../../../features/shared/useConnectivity';
import { experienceRepository, proposalRepository, userRepository } from '../../../repositories';
import { toISODate } from '../../../utils/dates';
import { serverStatus } from '../../../services/serverStatus';

isolateTests();
const today = () => toISODate(new Date());
const spies = () => ({ add: jest.spyOn(userRepository, 'addVisited'), create: jest.spyOn(experienceRepository, 'create'), propose: jest.spyOn(proposalRepository, 'proposeUpdate') });
const open = () => renderScreen(VisitReportScreen, { refugeId: 'aula' });
const next = async (times: number) => { for (let i = 0; i < times; i += 1) await press('visit-next'); };
/** Des del primer pas fins a l'últim, canviant un equipament si cal, i amb la ressenya feta. */
const fill = async (amenity?: string) => {
  await next(3);
  if (amenity) await press(`amenity-${amenity}`);
  await next(1);
  await press('condition-2');
  await type('visit-comment', 'Tot en ordre.');
};

it('hi porta el botó de la fitxa', async () => {
  await renderScreen(RefugeScreen, { id: 'aula' });
  await press('refuge-been');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('VisitReport', { refugeId: 'aula' });
});

it('només amb el dia n\'hi ha prou: es desa des del primer pas, i res més', async () => {
  const { add, create, propose } = spies();
  await open();
  await press('visit-quick');
  await waitFor(() => expect(add).toHaveBeenCalledWith('marta', 'aula', today()), WAIT);
  expect(await seeText(t('visitReport.done'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  expect(propose).not.toHaveBeenCalled();
  expect(mockNavigation.popTo).toHaveBeenCalledWith('Refuge', { id: 'aula', section: 'info' });
});

it('una ressenya a mitges no s\'envia: demana el que hi falta', async () => {
  const { add, create } = spies();
  await open();
  await next(4);
  await press('condition-2');
  await press('visit-send');
  expect(await seeText(t('experience.form.commentRequired'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  expect(add).not.toHaveBeenCalled();
});

it('ressenya i canvis de la fitxa s\'envien per separat, i del refugi només el que ha canviat', async () => {
  const { create, propose } = spies();
  await open();
  await fill('cheminee');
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
  await fill('cheminee');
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
  jest.spyOn(connectivity, 'useIsCutOff').mockReturnValue(true);
  jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
  const { add, create, propose } = spies();
  await open();
  await fill('cheminee');
  await press('visit-send');
  expect(await seeText(t('state.queued'))).toBeTruthy();
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('@refugis_outbox')) ?? '[]').map((entry: any) => entry.job.kind).sort()).toEqual(['correction', 'experience', 'visited']), WAIT);
  [add, create, propose].forEach((spy) => expect(spy).not.toHaveBeenCalled());
});

it('es pot corregir qualsevol dada de la fitxa, menys els enllaços, i només s\'envia el que ha canviat', async () => {
  const { create, propose } = spies();
  await open();
  await next(1);
  await type('refuge-name', 'Cabana d’Aula');
  await type('refuge-region', 'Couflens');
  await type('refuge-altitude', '1552');
  await next(1);
  await press('kind-closed');
  await type('refuge-description', 'Porta nova.');
  await next(2);
  expect(await seeText(t('visitReport.reviewed'))).toBeTruthy();
  await press('visit-send');
  await waitFor(() => expect(propose).toHaveBeenCalled(), WAIT);
  expect(propose.mock.calls[0][1]).toMatchObject({ name: 'Cabana d’Aula', region: 'Couflens', altitude: 1552, description: 'Porta nova.' });
  expect(Object.keys(propose.mock.calls[0][1]).sort()).toEqual(['altitude', 'description', 'name', 'region', 'type']);
  expect(create).not.toHaveBeenCalled();
});

it('no es passa de «Dades» amb una dada mal escrita, i el botó d\'enrere conserva el que s\'ha escrit', async () => {
  await open();
  await next(1);
  await type('refuge-altitude', 'mil');
  await press('visit-next');
  expect(await seeText(t('newRefuge.altitudeError'))).toBeTruthy();
  await type('refuge-altitude', '1552');
  await press('visit-next');
  await press('visit-back');
  expect((await screen.findByTestId('refuge-altitude', {}, WAIT)).props.value).toBe('1552');
});
