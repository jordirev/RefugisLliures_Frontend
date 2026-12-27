/** Les notificacions del mòbil: a quin compte van i què obren. */
import type { PushRepository } from '../../../repositories/types';

const mockRegister = jest.fn();
jest.mock('../../../services/NotificationsService', () => ({ NotificationsService: { registerDevice: (...args: unknown[]) => mockRegister(...args) } }));

let push: PushRepository;
let native: jest.Mocked<typeof import('expo-notifications')>;
const response = (id: string, data: object) => ({ notification: { request: { identifier: id, content: { data } } } }) as never;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  require('react-native').Platform.OS = 'android';
  native = require('expo-notifications');
  mockRegister.mockResolvedValue(undefined);
  push = require('../../../repositories/http/devicePush').devicePush;
});

it('registra el mòbil un cop per compte, i ho torna a provar si ha fallat', async () => {
  mockRegister.mockRejectedValueOnce(new Error('xarxa'));
  await expect(push.register('marta')).rejects.toThrow('xarxa');
  await push.register('marta');
  await push.register('marta');
  expect(mockRegister.mock.calls).toEqual([['marta', 'token'], ['marta', 'token']]);
});

it('en tancar la sessió esborra el token, i no fa res si no se n\'havia registrat cap', async () => {
  await push.forget();
  expect(native.unregisterForNotificationsAsync).not.toHaveBeenCalled();
  await push.register('marta');
  native.unregisterForNotificationsAsync.mockRejectedValueOnce(new Error('sense connexió'));
  await expect(push.forget()).rejects.toThrow();
  await push.forget();
  await push.forget();
  expect(native.unregisterForNotificationsAsync).toHaveBeenCalledTimes(2);
  await push.register('pau');
  expect(mockRegister).toHaveBeenLastCalledWith('pau', 'token');
});

it('un avís només obre la seva pantalla un cop', () => {
  native.getLastNotificationResponse.mockReturnValue(response('1', { path: 'reforma/r1', kind: 'renovation_changes' }));
  const listener = jest.fn();
  push.onOpened(listener);
  const tap = native.addNotificationResponseReceivedListener.mock.calls[0][0];
  expect(push.takeOpened()).toEqual({ path: 'reforma/r1', kind: 'renovation_changes' });
  tap(response('1', { path: 'reforma/r1', kind: 'renovation_changes' }));
  expect(listener).not.toHaveBeenCalled();
  tap(response('2', { path: 'avisos', kind: 'desconegut' }));
  tap(response('3', {}));
  expect(listener.mock.calls).toEqual([[{ path: 'avisos', kind: undefined }]]);
});

it('no torna a preguntar quan el sistema ja no ho permet', async () => {
  native.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
  expect(await push.ask()).toBe(false);
  expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(await push.permission()).toBe('blocked');
  native.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
  native.requestPermissionsAsync.mockResolvedValue({ granted: true } as never);
  expect(await push.ask()).toBe(true);
});
