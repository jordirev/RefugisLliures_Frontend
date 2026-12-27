/** Les notificacions del mòbil: a quin compte van i què obren. */
import type { PushRepository } from '../../../repositories/types';

const mockRegister = jest.fn();
jest.mock('../../../services/NotificationsService', () => ({ NotificationsService: { registerDevice: (...args: unknown[]) => mockRegister(...args) } }));

let push: PushRepository;
let native: jest.Mocked<typeof import('expo-notifications')>;
let deleteInstallations: jest.Mock;
const response = (id: string, data: object) => ({ notification: { request: { identifier: id, content: { data } } } }) as never;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  require('react-native').Platform.OS = 'android';
  native = require('expo-notifications');
  ({ deleteInstallations } = require('@react-native-firebase/installations'));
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

it('en tancar la sessió demana a Google que esborri l\'identificador, i ho torna a provar si no ha pogut', async () => {
  await push.forget();
  expect(deleteInstallations).not.toHaveBeenCalled();
  await push.register('marta');
  deleteInstallations.mockRejectedValueOnce(new Error('sense connexió'));
  await expect(push.forget()).rejects.toThrow();
  await push.forget();
  await push.forget();
  expect(deleteInstallations).toHaveBeenCalledTimes(2);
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

it('registra el token nou quan Firebase el canvia, i avisa si no pot', async () => {
  const onError = jest.fn();
  const stop = push.onTokenChange('marta', onError);
  const change = native.addPushTokenListener.mock.calls[0][0];
  change({ type: 'android', data: 'nou' });
  await push.forget();
  expect(mockRegister).toHaveBeenCalledWith('marta', 'nou');
  mockRegister.mockRejectedValueOnce(new Error('xarxa'));
  change({ type: 'android', data: 'un altre' });
  await push.forget();
  expect(onError).toHaveBeenCalledTimes(1);
  stop();
  expect(native.addPushTokenListener.mock.results[0].value.remove).toHaveBeenCalled();
});

it('amb l\'app oberta diu de quin tipus és l\'avís, i també l\'ensenya', async () => {
  const listener = jest.fn();
  push.onReceived(listener);
  const receive = native.addNotificationReceivedListener.mock.calls[0][0];
  receive((response('1', { kind: 'proposals' }) as { notification: never }).notification);
  receive((response('2', { kind: 'desconegut' }) as { notification: never }).notification);
  expect(listener.mock.calls).toEqual([['proposals']]);
  const { handleNotification } = native.setNotificationHandler.mock.calls[0][0]!;
  expect(await handleNotification({} as never)).toMatchObject({ shouldShowBanner: true, shouldShowList: true });
});

it('a l\'iPhone no fa res', async () => {
  jest.resetModules();
  jest.clearAllMocks();
  require('react-native').Platform.OS = 'ios';
  const ios: PushRepository = require('../../../repositories/http/devicePush').devicePush;
  const nativeIos: typeof native = require('expo-notifications');
  expect([ios.isSupported, await ios.permission(), await ios.ask(), ios.takeOpened()]).toEqual([false, 'blocked', false, null]);
  [ios.onTokenChange('marta', jest.fn()), ios.onOpened(jest.fn()), ios.onReceived(jest.fn())].forEach((stop) => stop());
  await ios.forget();
  for (const call of [nativeIos.setNotificationHandler, nativeIos.requestPermissionsAsync, nativeIos.addPushTokenListener, nativeIos.unregisterForNotificationsAsync]) expect(call).not.toHaveBeenCalled();
});
