/** Estirar avall torna a demanar les dades sense perdre el que ja es veia. */
import React from 'react';
import { renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, seeText, WAIT } from '../../testHelpers/actions';
import { act, screen, waitFor } from '@testing-library/react-native';
import { SavedScreen } from '../../../features/saved';
import { userRepository } from '../../../repositories';

isolateTests();
const control = () => screen.getByTestId('saved-scroll').props.refreshControl.props;
const pull = () => act(async () => { control().onRefresh(); });

it('torna a demanar els desats i la rodeta s\'atura en acabar', async () => {
  const list = jest.spyOn(userRepository, 'listFavourites');
  await renderScreen(SavedScreen);
  await screen.findByTestId('save-armena', {}, WAIT);
  const before = list.mock.calls.length;
  await pull();
  await waitFor(() => expect(list.mock.calls.length).toBe(before + 1), WAIT);
  await waitFor(() => expect(control().refreshing).toBe(false), WAIT);
});

it('si el servidor falla, avisa i deixa el que ja hi havia', async () => {
  await renderScreen(SavedScreen);
  await screen.findByTestId('save-armena', {}, WAIT);
  jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(new Error('servidor'));
  await pull();
  expect(await seeText(t('state.reloadFailed'))).toBeTruthy();
  expect(screen.getByTestId('save-armena')).toBeTruthy();
  expect(control().refreshing).toBe(false);
});

it('només demana la llista que es veu, i en tornar-hi no la torna a demanar', async () => {
  const favourites = jest.spyOn(userRepository, 'listFavourites');
  let arrive!: () => void;
  const dates = userRepository.listVisitedWithDates;
  const visited = jest.spyOn(userRepository, 'listVisitedWithDates').mockImplementation(async (uid) => {
    await new Promise<void>((resolve) => { arrive = resolve; });
    return dates(uid);
  });
  const params: { list: string } = { list: 'favourites' };
  let paint!: () => void;
  const Host = () => {
    const [, bump] = React.useState(0);
    paint = () => bump((times) => times + 1);
    return <SavedScreen />;
  };
  const go = (list: string) => act(async () => { params.list = list; paint(); });

  await renderScreen(Host, params);
  await screen.findByTestId('save-armena', {}, WAIT);
  expect(visited).not.toHaveBeenCalled();
  // La del costat, que es veu en lliscar, encara no sap res: no pot dir que és buida
  expect(screen.queryByText(t('saved.visitedEmptyTitle'), { includeHiddenElements: true })).toBeNull();

  await go('visited');
  expect(visited).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(t('saved.visitedEmptyTitle'))).toBeNull();
  await act(async () => { arrive(); });
  expect(await seeText(t('saved.highest'))).toBeTruthy();

  await go('favourites');
  await go('visited');
  expect([favourites.mock.calls.length, visited.mock.calls.length]).toEqual([1, 1]);
});
