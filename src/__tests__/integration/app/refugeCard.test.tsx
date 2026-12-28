import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { screen, waitFor, within } from '@testing-library/react-native';
import { t } from '../../testHelpers/realCatalan';
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { WAIT, isolateTests, press, type, wait } from '../../testHelpers/actions';
import { Button } from '../../../design-system';
import { SearchScreen } from '../../../features/map';
import { ProfileScreen } from '../../../features/profile';
import { SavedScreen } from '../../../features/saved';
import { useVisitedRefuge } from '../../../features/shared/useSavedRefuge';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { userRepository } from '../../../repositories';
import { ME } from '../../../repositories/mock/seed';

isolateTests();
const VISITED = { list: 'visited' };
const card = (id: string) => screen.findByTestId(`refuge-${id}`, {}, WAIT);
const savedJobs = async () => JSON.parse((await AsyncStorage.getItem('@refugis_outbox')) ?? '[]').map((entry: { job: unknown }) => entry.job);

describe('La cerca ensenya la mateixa targeta que les altres llistes', () => {
  it('amb el lloc, l\'altitud, les places, l\'estat i el cor', async () => {
    await renderScreen(SearchScreen);
    await type('search-input', 'arme');
    const found = within(await card('armena'));
    expect(found.getByText('Seira, Aragó')).toBeTruthy();
    expect(found.getByText('20')).toBeTruthy();
    expect(found.getByText(t('conditions.2'))).toBeTruthy();
    expect(screen.getByTestId('save-armena')).toBeTruthy();
  });

  it('tocar el cor el treu de preferits sense obrir el refugi', async () => {
    const remove = jest.spyOn(userRepository, 'removeFavourite').mockResolvedValue(true);
    await renderScreen(SearchScreen);
    await type('search-input', 'arme');
    await press('save-armena');
    await waitFor(() => expect(remove).toHaveBeenCalledWith(ME, 'armena'), WAIT);
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });
});

describe('Desmarcar un refugi visitat', () => {
  let remove: jest.SpyInstance;
  beforeEach(async () => {
    await AsyncStorage.clear();
    remove = jest.spyOn(userRepository, 'removeVisited').mockResolvedValue(true);
  });
  const unmark = async (id: string) => {
    await card(id);
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] });
    await press(`unvisit-${id}`);
  };

  it('desapareix a l\'instant, també del resum, i s\'envia quan ja no es pot desfer', async () => {
    await renderScreen(SavedScreen, VISITED);
    await unmark('armena');
    expect(screen.queryByTestId('refuge-armena')).toBeNull();
    expect(screen.getByText(t('saved.visitedCount', { count: 2 }))).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
    await wait(UNDO_MS + 100);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(ME, 'armena');
    expect(screen.queryByTestId('refuge-armena')).toBeNull();
  });

  it('«Desfer» el torna amb el dia que tenia i no envia res', async () => {
    await renderScreen(SavedScreen, VISITED);
    await unmark('armena');
    await press('snackbar-action');
    expect(within(screen.getByTestId('refuge-armena')).getByText(/12/)).toBeTruthy();
    await wait(UNDO_MS + 100);
    expect(remove).not.toHaveBeenCalled();
  });

  it('si el servidor falla, torna a la llista i ho diu', async () => {
    remove.mockRejectedValue(Object.assign(new Error('500'), { status: 500 }));
    await renderScreen(SavedScreen, VISITED);
    await unmark('armena');
    await wait(UNDO_MS + 100);
    expect(screen.getByTestId('refuge-armena')).toBeTruthy();
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
  });

  it('sense connexió espera a la bústia i no torna a la llista', async () => {
    remove.mockRejectedValue(Object.assign(new Error('Network request failed'), { code: 'network', status: 0 }));
    await renderScreen(SavedScreen, VISITED);
    await unmark('armena');
    await wait(UNDO_MS + 100);
    expect(await savedJobs()).toEqual([{ kind: 'visited', refugeId: 'armena', date: null }]);
    expect(screen.queryByTestId('refuge-armena')).toBeNull();
  });

  it('en treure l\'últim surt la pantalla buida', async () => {
    const get = userRepository.getById;
    jest.spyOn(userRepository, 'getById').mockImplementation(async (uid) => ({ ...(await get(uid))!, visited_refuges: ['armena'] }));
    await renderScreen(SavedScreen, VISITED);
    await unmark('armena');
    expect(screen.getByText(t('saved.visitedEmptyTitle'))).toBeTruthy();
    await wait(UNDO_MS + 100);
  });

  it('el perfil tampoc el compta mentre es pot desfer', async () => {
    const Both = () => <><SavedScreen /><ProfileScreen /></>;
    await renderScreen(Both, VISITED);
    await screen.findAllByTestId('refuge-armena', {}, WAIT);
    await waitFor(() => expect(screen.getAllByTestId('refuge-armena')).toHaveLength(2), WAIT);
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] });
    await press('unvisit-armena');
    expect(screen.queryAllByTestId('refuge-armena')).toHaveLength(0);
    await wait(UNDO_MS + 100);
  });

  it('si mentrestant s\'hi torna a marcar, no es desmarca', async () => {
    const add = jest.spyOn(userRepository, 'addVisited').mockResolvedValue(null);
    const Mark = () => { const { mark } = useVisitedRefuge('armena'); return <Button testID="mark" label="Marcar" onPress={() => mark('2026-12-27')} />; };
    const Both = () => <><SavedScreen /><Mark /></>;
    await renderScreen(Both, VISITED);
    await unmark('armena');
    await press('mark');
    await wait(UNDO_MS + 100);
    expect(add).toHaveBeenCalledWith(ME, 'armena', '2026-12-27');
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByTestId('refuge-armena')).toBeTruthy();
  });
});
