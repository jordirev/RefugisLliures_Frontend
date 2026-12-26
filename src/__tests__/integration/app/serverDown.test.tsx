/** La franja que diu que el servidor no respon. */
import { mockControl, renderWithClock } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests } from '../../testHelpers/actions';
import React from 'react';
import NetInfo from '@react-native-community/netinfo';
import { screen } from '@testing-library/react-native';
import { ProfileScreen } from '../../../features/profile';
import { serverRepository } from '../../../repositories';
import { PATIENCE } from '../../../services/serverStatus';
import { ServerFrame } from '../../../shell/ServerFrame';

isolateTests();
afterEach(() => { mockControl.offline = false; jest.useRealTimers(); });
const Framed = () => <ServerFrame><ProfileScreen /></ServerFrame>;

it('surt mentre el servidor està caigut; quan torna, marxa i es carrega el que faltava', async () => {
  mockControl.offline = true;
  const wait = await renderWithClock(Framed, 'profile-screen');
  await wait(PATIENCE + 1_000);
  expect(screen.getByText(t('state.serverDown'))).toBeTruthy();
  expect(screen.getByText(t('state.errorProfile'))).toBeTruthy();
  expect(screen.queryByTestId('open-my-proposals')).toBeNull();
  mockControl.offline = false;
  await wait(20_000);
  expect(screen.queryByTestId('server-down')).toBeNull();
  expect(screen.queryByText(t('state.errorProfile'))).toBeNull();
  expect(screen.getByTestId('profile-name').props.children).toBeTruthy();
  expect(screen.getByTestId('open-my-proposals')).toBeTruthy();
});

it('sense connexió al telèfon no surt', async () => {
  mockControl.offline = true;
  jest.spyOn(serverRepository, 'isUp').mockRejectedValue(new Error('tall'));
  jest.spyOn(NetInfo, 'refresh').mockResolvedValue({ isConnected: false, isInternetReachable: false } as any);
  const wait = await renderWithClock(Framed, 'profile-screen');
  await wait(PATIENCE * 2);
  expect(screen.queryByTestId('server-down')).toBeNull();
  expect(screen.getByText(t('state.errorOffline'))).toBeTruthy();
});
