/** La franja que diu que no hi ha connexió o que el servidor no respon. */
import { mockControl, renderScreen, renderWithClock } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, type } from '../../testHelpers/actions';
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { act, screen } from '@testing-library/react-native';
import { ProfileScreen } from '../../../features/profile';
import { SavedScreen } from '../../../features/saved';
import { RefugeScreen } from '../../../features/refuge';
import { pendingCount, startOutbox } from '../../../features/shared/outbox';
import { doubtRepository, serverRepository, userRepository } from '../../../repositories';
import { PATIENCE, serverStatus } from '../../../services/serverStatus';
import { ConnectionFrame } from '../../../shell/ConnectionFrame';
import * as auth from '../../../contexts/AuthContext';

isolateTests();
afterEach(() => { mockControl.offline = false; jest.useRealTimers(); });
const Framed = () => <ConnectionFrame><ProfileScreen /></ConnectionFrame>;
const FramedSaved = () => <ConnectionFrame><SavedScreen /></ConnectionFrame>;
const FramedDoubts = () => <ConnectionFrame><RefugeScreen /></ConnectionFrame>;
const DOWN = `${t('state.serverDown')} ${t('state.serverDownText')}`;
const KNOWN = 5_000;

it('surt mentre el servidor està caigut; quan torna, marxa i es carrega el que faltava', async () => {
  mockControl.offline = true;
  const wait = await renderWithClock(Framed, 'profile-screen');
  await wait(PATIENCE + 1_000);
  expect(screen.getByText(DOWN)).toBeTruthy();
  expect(screen.getByText(t('state.errorProfile'))).toBeTruthy();
  expect(screen.queryByTestId('open-my-proposals')).toBeNull();
  mockControl.offline = false;
  await wait(20_000);
  expect(screen.queryByTestId('banner-down')).toBeNull();
  expect(screen.queryByText(t('state.errorProfile'))).toBeNull();
  expect(screen.getByTestId('profile-name').props.children).toBeTruthy();
  expect(screen.getByTestId('open-my-proposals')).toBeTruthy();
});

it('si el que falta és la connexió, ho diu amb una altra franja i no culpa el servidor', async () => {
  mockControl.offline = true;
  jest.spyOn(serverRepository, 'isUp').mockRejectedValue(new Error('tall'));
  jest.spyOn(NetInfo, 'refresh').mockResolvedValue({ isConnected: false, isInternetReachable: false } as any);
  const wait = await renderWithClock(Framed, 'profile-screen');
  await wait(PATIENCE * 2);
  expect(screen.queryByTestId('banner-down')).toBeNull();
  expect(screen.getByTestId('banner-offline')).toBeTruthy();
  expect(screen.getByText(`${t('state.offlineTitle')} ${t('state.offlineText')}`)).toBeTruthy();
  expect(screen.getByText(t('state.errorOffline'))).toBeTruthy();
});

it.each([
  ['abans d\'entrar', false, 'entry.offlineHint'],
  ['sense sessió', true, 'state.offlineNoSession'],
])('%s, la franja diu què s\'hi pot fer', async (_when, isOfflineMode, hint) => {
  const real = auth.useAuth;
  jest.spyOn(auth, 'useAuth').mockImplementation(() => ({ ...real(), firebaseUser: null, isOfflineMode }));
  jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
  await renderScreen(Framed);
  expect(await screen.findByText(`${t('state.offlineTitle')} ${t(hint)}`)).toBeTruthy();
});

it('en tornar la connexió, la franja marxa', async () => {
  const listeners = new Set<(state: any) => void>();
  jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; });
  const tell = (isConnected: boolean) => act(async () => { [...listeners].forEach((listener) => listener({ isConnected })); });
  await renderScreen(Framed);
  expect(await screen.findByTestId('profile-screen')).toBeTruthy();
  expect(screen.queryByTestId('banner-offline')).toBeNull();
  await tell(false);
  expect(screen.getByTestId('banner-offline')).toBeTruthy();
  await tell(true);
  expect(screen.queryByTestId('banner-offline')).toBeNull();
});

it('amb el servidor caigut es pot continuar escrivint, i s\'envia sol quan torna', async () => {
  await AsyncStorage.removeItem('@refugis_outbox');
  const wait = await renderWithClock(FramedDoubts, 'doubt-input', { id: 'armena', section: 'doubts' });
  mockControl.offline = true;
  serverStatus.suspect();
  await wait(KNOWN);
  expect(screen.getByText(DOWN)).toBeTruthy();
  const create = jest.spyOn(doubtRepository, 'create');
  const stop = startOutbox({ invalidateQueries: jest.fn() } as any);
  await type('doubt-input', 'Hi ha aigua?');
  await press('doubt-send');
  await wait(1_000);
  expect(screen.getByText(t('state.queued'))).toBeTruthy();
  expect(screen.getByText(t('unsent.waiting'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  mockControl.offline = false;
  await wait(20_000);
  expect(create).toHaveBeenCalledTimes(1);
  expect(await pendingCount()).toBe(0);
  stop();
});

it.each(['favourites', 'visited'])('a Desats (%s), si ja se sap que el servidor falla, es diu de seguida', async (list) => {
  mockControl.offline = true;
  const wait = await renderWithClock(FramedSaved, 'saved-screen', { list });
  await wait(KNOWN);
  expect(screen.getByTestId('banner-down')).toBeTruthy();
  expect(screen.getByText(t('state.errorSaved'))).toBeTruthy();
  mockControl.offline = false;
  await wait(20_000);
  expect(screen.queryByTestId('banner-down')).toBeNull();
  expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
});

it('a Desats, si el servidor només triga, no es diu res fins passats els 20 segons', async () => {
  jest.spyOn(userRepository, 'listFavourites').mockReturnValue(new Promise(() => undefined));
  const wait = await renderWithClock(FramedSaved, 'saved-screen', { list: 'favourites' });
  await wait(PATIENCE - 5_000);
  expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
  await wait(6_000);
  expect(screen.getByText(t('state.errorSaved'))).toBeTruthy();
});
