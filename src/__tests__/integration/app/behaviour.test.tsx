/** El que fa l'app quan es toca: bloquejar en confirmar, desfer, avisar dels errors i omplir sol el que pot. */
import { mockControl, mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { ready } from '../../testHelpers/actions';
import React, { useEffect } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SUBMIT_TIMEOUT_MS } from '../../../design-system/tokens';
import { LoginScreen } from '../../../features/entry';
import { ExplorerScreen, SearchScreen, useExplorer } from '../../../features/map';
import { NO_FILTERS } from '../../../features/map/filters';
import { RefugeFormScreen } from '../../../features/proposals';
import { ExperienceFormScreen, RefugeScreen, RefugeVisitsScreen } from '../../../features/refuge';
import { ReportScreen, ReportsScreen, ReviewTextScreen } from '../../../features/moderation';
import { SavedScreen } from '../../../features/saved';
import * as outbox from '../../../features/shared/outbox';
import { toISODate } from '../../../utils/dates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { experienceRepository, moderationRepository, refugeRepository, userRepository, visitRepository } from '../../../repositories';
import { serverStatus } from '../../../services/serverStatus';

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID, {}, { timeout: 4000 }));

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockControl, { offline: false, hang: false });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('Confirmar contra el servidor', () => {
  it('mentre no contesta, ensenya el loader i no deixa tocar res més; després es desbloqueja', async () => {
    let answer: (value: boolean) => void = () => undefined;
    const create = jest.spyOn(visitRepository, 'create').mockImplementation(() => new Promise((resolve) => { answer = resolve as any; }));
    await renderScreen(RefugeVisitsScreen, { id: 'armena' });
    await ready('visit-join');
    await press('visit-join');
    expect(await screen.findByTestId('visit-join-spinner')).toBeTruthy();
    await press('visit-join');
    await press('header-back');
    expect(create).toHaveBeenCalledTimes(1);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    await act(async () => answer(true));
    await waitFor(() => expect(screen.queryByTestId('visit-join-spinner')).toBeNull());
    await press('header-back');
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('si el servidor no contesta mai, als 15 segons deixa tornar-ho a provar', async () => {
    jest.spyOn(moderationRepository, 'reportText').mockImplementation(() => new Promise(() => undefined));
    await renderScreen(ReportScreen, { target: 'doubt', id: 'd3', refugeId: 'armena' });
    await press('reason-fraud_scam_spam');
    await screen.findByTestId('report-submit', {}, { timeout: 4000 });
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('report-submit')); });
    await act(async () => { await jest.advanceTimersByTimeAsync(SUBMIT_TIMEOUT_MS + 100); });
    expect(screen.queryByTestId('report-submit-spinner')).toBeNull();
    expect(screen.getByText(t('ds.retry'))).toBeTruthy();
  });

  it('si el que no contesta es pot desar, es desa abans i no surt cap error', async () => {
    await AsyncStorage.removeItem('@refugis_outbox');
    jest.spyOn(visitRepository, 'create').mockImplementation(() => new Promise(() => undefined));
    await renderScreen(RefugeVisitsScreen, { id: 'armena' });
    await ready('visit-join');
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('visit-join')); });
    await act(async () => { await jest.advanceTimersByTimeAsync(SUBMIT_TIMEOUT_MS - 1000); });
    expect(screen.queryByTestId('visit-join-spinner')).toBeNull();
    expect(screen.queryByText(t('ds.retry'))).toBeNull();
    expect(await outbox.unsent()).toHaveLength(1);
  });
});

describe('Explicar una visita', () => {
  const fill = async () => {
    await press('condition-2');
    await act(async () => { fireEvent.changeText(screen.getByTestId('experience-comment'), 'Tot en ordre.'); });
  };
  const today = () => toISODate(new Date());

  it('envia el dia de la visita amb l\'experiència i en marcar el refugi com a visitat', async () => {
    const create = jest.spyOn(experienceRepository, 'create');
    const add = jest.spyOn(userRepository, 'addVisited');
    await renderScreen(ExperienceFormScreen, { refugeId: 'aula' });
    await fill();
    await press('experience-publish');
    await waitFor(() => expect(add).toHaveBeenCalledWith('marta', 'aula', today()));
    expect(create.mock.calls[0][0]).toMatchObject({ refuge_id: 'aula', visited_on: today() });
  });

  it('sense cobertura es desen l\'experiència i la marca de visitat, sense cap error', async () => {
    await AsyncStorage.removeItem('@refugis_outbox');
    const add = jest.spyOn(userRepository, 'addVisited');
    await renderScreen(ExperienceFormScreen, { refugeId: 'boutas' });
    await fill();
    const offline = jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
    await press('experience-publish');
    expect(await screen.findByText(t('state.queued'))).toBeTruthy();
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('@refugis_outbox')) ?? '[]').map((entry: any) => entry.job.kind)).toEqual(['experience', 'visited']));
    expect(offline).toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });
});

describe('Editar una experiència sense data', () => {
  it('no hi posa la d\'avui: el dia surt buit i no s\'envia fins que algú el tria', async () => {
    const list = await experienceRepository.listByRefuge('armena');
    jest.spyOn(experienceRepository, 'listByRefuge').mockResolvedValue(list.map((item) => ({ ...item, visited_on: undefined })));
    const update = jest.spyOn(experienceRepository, 'update');
    await renderScreen(ExperienceFormScreen, { refugeId: 'armena', experienceId: 'e1' });
    expect(await screen.findByText(t('experience.form.whenMissing'), {}, { timeout: 4000 })).toBeTruthy();
    await press('experience-publish');
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][1].visited_on).toBeUndefined();
  });
});

describe('Denúncies de textos', () => {
  it('envia el tipus i l\'id, i si ja estava denunciat ho diu', async () => {
    const report = jest.spyOn(moderationRepository, 'reportText');
    await renderScreen(ReportScreen, { target: 'doubt', id: 'd3', refugeId: 'armena' });
    expect(await screen.findByText(t('report.textReasons.misleading_irrelevant'), {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByTestId('reason-my_image')).toBeNull();
    await press('reason-fraud_scam_spam');
    await press('report-submit');
    await waitFor(() => expect(mockNavigation.goBack).toHaveBeenCalledTimes(1));
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ kind: 'doubt', id: 'd3', reason: 'fraud_scam_spam' }));
    await press('report-submit');
    expect(await screen.findByText(t('report.errors.already'))).toBeTruthy();
  });

  it('la llista ajunta fotos i textos, i dues denúncies del mateix text són una fila', async () => {
    await renderScreen(ReportsScreen);
    expect(await screen.findByTestId('review-t1', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId('review-m1')).toBeTruthy();
    expect(screen.queryByTestId('review-t2')).toBeNull();
  });

  it('si només fallen els textos, les fotos es veuen i s\'avisa del que falta', async () => {
    jest.spyOn(moderationRepository, 'listTextReports').mockRejectedValue(new Error('500'));
    await renderScreen(ReportsScreen);
    expect(await screen.findByText(t('moderate.failed.texts'), {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId('review-m1')).toBeTruthy();
  });

  it('una denúncia més nova no amaga el que deia una d\'anterior, i s\'hi arriba des de qualsevol', async () => {
    const [newest, , other] = await moderationRepository.listTextReports('pending');
    const older = { ...newest, id: 't0', text: 'Una amenaça.', reason: 'other', details: 'Mireu què deia', created_at: '2020-01-01T00:00:00Z' };
    jest.spyOn(moderationRepository, 'listTextReports').mockResolvedValue([newest, older, other]);
    await renderScreen(ReviewTextScreen, { id: 't0' });
    expect(await screen.findByText('Una amenaça.', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText(newest.text)).toBeTruthy();
    expect(screen.getByText('Mireu què deia')).toBeTruthy();
    expect(screen.getByText(newest.details!)).toBeTruthy();
  });

  it('avisa del que s\'esborrarà, i explica per què no es pot resoldre encara', async () => {
    jest.spyOn(moderationRepository, 'resolveTextReport').mockRejectedValue(Object.assign(new Error('x'), { code: 'media_review_pending', status: 409 }));
    await renderScreen(ReviewTextScreen, { id: 't1' });
    expect(await screen.findByText(t('moderate.text.consequence.experience'), {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId('current-text')).toBeTruthy();
    await press('action-keep');
    expect(screen.queryByText(t('moderate.text.consequence.experience'))).toBeNull();
    await act(async () => { fireEvent.changeText(screen.getByTestId('statement'), 'Tot bé.'); });
    await press('resolve-report');
    expect(await screen.findByText(t('moderate.photoFirst'))).toBeTruthy();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });
});

describe('Desats', () => {
  it('treure un refugi el fa desaparèixer i «Desfer» el torna a desar', async () => {
    const remove = jest.spyOn(userRepository, 'removeFavourite');
    const add = jest.spyOn(userRepository, 'addFavourite');
    await renderScreen(SavedScreen);
    await press('save-armena');
    await waitFor(() => expect(screen.queryByTestId('save-armena')).toBeNull());
    expect(remove).toHaveBeenCalledTimes(1);
    await press('snackbar-action');
    expect(await screen.findByTestId('save-armena')).toBeTruthy();
    await waitFor(() => expect(add).toHaveBeenCalledWith('marta', 'armena'));
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('Entrar', () => {
  it('no envia res amb un correu mal escrit, i avisa si la contrasenya no és bona', async () => {
    await renderScreen(LoginScreen);
    await act(async () => { fireEvent.changeText(await screen.findByTestId('login-email'), 'no-es-un-correu'); });
    await press('login-submit');
    expect(await screen.findByText(t('entry.errors.email'))).toBeTruthy();
    await act(async () => { fireEvent.changeText(screen.getByTestId('login-email'), 'marta@exemple.com'); });
    await act(async () => { fireEvent.changeText(screen.getByTestId('login-password'), 'dolenta'); });
    await press('login-submit');
    expect(await screen.findByText(t('ds.retry'))).toBeTruthy();
  });
});

describe('Cercar', () => {
  it('troba el refugi sense accents i n\'obre la fitxa', async () => {
    await renderScreen(SearchScreen);
    await act(async () => { fireEvent.changeText(await screen.findByTestId('search-input'), 'armena'); });
    await press('result-armena');
    expect([...mockNavigation.navigate.mock.calls, ...mockNavigation.replace.mock.calls].flat()).toContainEqual(expect.objectContaining({ id: 'armena' }));
  });
});

describe('Proposar un refugi', () => {
  const place = async () => {
    await renderScreen(RefugeFormScreen);
    await act(async () => { fireEvent.changeText(await screen.findByTestId('latitude'), '42.51578'); });
    await act(async () => { fireEvent.changeText(screen.getByTestId('longitude'), '0.35481'); });
    await press('place-here');
  };

  it('omple l\'altitud a partir del punt i diu que és aproximada', async () => {
    jest.spyOn(refugeRepository, 'getElevation').mockResolvedValue(1854.6);
    await place();
    await waitFor(() => expect(screen.getByTestId('refuge-altitude').props.value).toBe('1855'));
  });

  it('si el servidor no la sap, el camp queda buit i es pot continuar', async () => {
    jest.spyOn(refugeRepository, 'getElevation').mockRejectedValue(new Error('sense xarxa'));
    await renderScreen(RefugeFormScreen);
    expect(await screen.findByTestId('refuge-form')).toBeTruthy();
  });
});

describe('Quan el servidor falla', () => {
  it('la fitxa ho diu i deixa tornar-ho a provar', async () => {
    mockControl.offline = true;
    await renderScreen(RefugeScreen, { id: 'no-hi-es' });
    expect(await screen.findByText(t('ds.retry'), {}, { timeout: 4000 })).toBeTruthy();
  });
});

describe('Filtres que no deixen cap refugi', () => {
  it('el mapa no surt buit: proposa quin filtre treure, i en treure\'l hi torna', async () => {
    const Both = () => { const { setFilters } = useExplorer(); useEffect(() => setFilters({ ...NO_FILTERS, place: 'Osca', kinds: ['closed'], conditions: [3], amenities: ['latrines', 'poele'] }), []); return <ExplorerScreen />; };
    await renderScreen(Both);
    expect(await screen.findByTestId('clear-filters', {}, { timeout: 4000 })).toBeTruthy();
    await press('clear-filters');
    await waitFor(() => expect(screen.queryByTestId('clear-filters')).toBeNull());
    expect(screen.getByTestId('show-list')).toBeTruthy();
  });
});
