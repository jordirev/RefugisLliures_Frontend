/** Configuració de les notificacions, i quan es demana el permís. */
import { mockControl, mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { isolateTests, press, seeText, gone } from '../../testHelpers/actions';
import { renderHook, screen, waitFor, act } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { AppState, Linking, type AppStateStatus } from 'react-native';
import { queryClient } from '../../../config/queryClient';
import { NotificationsScreen, SettingsScreen } from '../../../features/profile';
import { refreshAfter, usePushRegistration } from '../../../hooks/usePush';
import { useJoinRenovation } from '../../../hooks/useRenovationsQuery';
import { pushRepository, renovationRepository } from '../../../repositories';

isolateTests();
const isOn = (kind: string) => screen.getByTestId(`notify-${kind}`).props.accessibilityState.checked;

it('s\'hi arriba des de Configuració', async () => {
  await renderScreen(SettingsScreen);
  await press('open-notifications');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Notifications');
});

it('cada tipus s\'apaga per separat, i si el servidor falla torna com era', async () => {
  await renderScreen(NotificationsScreen);
  await press('notify-proposals');
  await waitFor(() => expect(isOn('proposals')).toBe(false));
  expect(isOn('moderation')).toBe(true);
  mockControl.offline = true;
  await press('notify-moderation');
  await seeText(/No s’ha pogut/);
  expect([isOn('moderation'), isOn('proposals')]).toEqual([true, false]);
});

it('sense permís ho diu i deixa activar-les', async () => {
  await renderScreen(NotificationsScreen);
  await press('allow-notifications');
  await gone('allow-notifications');
});

it('en apuntar-se a una reforma es demana el permís i es registra el mòbil', async () => {
  const ask = jest.spyOn(pushRepository, 'ask').mockResolvedValue(true);
  const register = jest.spyOn(pushRepository, 'register');
  jest.spyOn(renovationRepository, 'join').mockResolvedValue({ id: 'r1', refuge_id: 'aula' } as never);
  const { result } = await renderHook(() => useJoinRenovation(), { wrapper: ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> });
  expect(ask).not.toHaveBeenCalled();
  await act(async () => { await result.current.mutateAsync('r1'); });
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
});

describe('registre del mòbil', () => {
  let toActive: (state: AppStateStatus) => void = () => undefined;
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => { toActive = listener as typeof toActive; return { remove: jest.fn() } as never; });
  });

  it('només amb permís, i ho torna a mirar en tornar a l\'app', async () => {
    const permission = jest.spyOn(pushRepository, 'permission').mockResolvedValue('askable');
    const register = jest.spyOn(pushRepository, 'register').mockRejectedValueOnce(new Error('xarxa'));
    const { unmount } = await renderHook(() => usePushRegistration('marta'));
    await waitFor(() => expect(permission).toHaveBeenCalledTimes(1));
    expect(register).not.toHaveBeenCalled();
    permission.mockResolvedValue('granted');
    await act(async () => toActive('background'));
    expect(register).not.toHaveBeenCalled();
    await act(async () => toActive('active'));
    await act(async () => toActive('active'));
    expect(register.mock.calls).toEqual([['marta'], ['marta']]);
    await unmount();
  });

  it('sense sessió no fa res', async () => {
    const permission = jest.spyOn(pushRepository, 'permission');
    await renderHook(() => usePushRegistration(undefined));
    expect(permission).not.toHaveBeenCalled();
  });

  it('si s\'activen als ajustos del telèfon, la pantalla ho veu en tornar', async () => {
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const permission = jest.spyOn(pushRepository, 'permission').mockResolvedValue('blocked');
    await renderScreen(NotificationsScreen);
    await press('allow-notifications');
    expect(settings).toHaveBeenCalled();
    permission.mockResolvedValue('granted');
    await act(async () => toActive('active'));
    await gone('allow-notifications');
  });
});

it('en arribar un avís es tornen a demanar les dades que ha canviat', () => {
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  refreshAfter('doubt_answers');
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['doubts'] });
});
