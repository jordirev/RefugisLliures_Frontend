/** App Check: d'on surt el token i què passa quan no n'hi ha. */
import { Platform } from 'react-native';

const mockGetToken = jest.fn();
const mockInitialize = jest.fn((..._args: any[]) => 'instance');
const mockProvider = jest.fn();
jest.mock('@react-native-firebase/app-check', () => ({
  getToken: (...args: any[]) => mockGetToken(...args),
  initializeAppCheck: (...args: any[]) => mockInitialize(...args),
  ReactNativeFirebaseAppCheckProvider: function (options: any) { mockProvider(options); },
}));

const realOS = Platform.OS;
/** Cada test comença amb el mòdul acabat de carregar: recorda si hi ha App Check. */
const load = (os = 'android') => {
  let subject: typeof import('../../../services/appCheck');
  (Platform as any).OS = os;
  jest.isolateModules(() => { subject = require('../../../services/appCheck'); });
  return subject!.getAppCheckToken;
};

afterEach(() => { (Platform as any).OS = realOS; jest.useRealTimers(); });

it('torna el token i només s\'inicialitza un cop', async () => {
  mockGetToken.mockResolvedValue({ token: 'abc' });
  const getAppCheckToken = load();
  expect(await getAppCheckToken()).toBe('abc');
  expect(await getAppCheckToken()).toBe('abc');
  expect(mockInitialize).toHaveBeenCalledTimes(1);
  expect(mockGetToken).toHaveBeenCalledWith('instance');
});

it('l\'app publicada fa servir Play Integrity i la de desenvolupament, el proveïdor de proves', async () => {
  mockGetToken.mockResolvedValue({ token: 'abc' });
  await load()();
  expect(mockProvider).toHaveBeenLastCalledWith({ android: expect.objectContaining({ provider: 'debug' }) });
  (global as any).__DEV__ = false;
  try { await load()(); } finally { (global as any).__DEV__ = true; }
  expect(mockProvider).toHaveBeenLastCalledWith({ android: { provider: 'playIntegrity' } });
});

it.each(['web', 'ios'])('a %s no n\'hi ha', async (os) => {
  expect(await load(os)()).toBeNull();
  expect(mockInitialize).not.toHaveBeenCalled();
});

it('sense el mòdul natiu, null i no ho torna a intentar', async () => {
  mockInitialize.mockImplementationOnce(() => { throw new Error('No native module'); });
  const getAppCheckToken = load();
  expect(await getAppCheckToken()).toBeNull();
  expect(await getAppCheckToken()).toBeNull();
  expect(mockInitialize).toHaveBeenCalledTimes(1);
});

it('si Play Integrity falla, null, i el proper cop ho torna a provar', async () => {
  mockGetToken.mockRejectedValueOnce(new Error('403')).mockResolvedValueOnce({ token: 'abc' });
  const getAppCheckToken = load();
  expect(await getAppCheckToken()).toBeNull();
  expect(await getAppCheckToken()).toBe('abc');
});

it('no espera més de 10 segons', async () => {
  jest.useFakeTimers();
  mockGetToken.mockReturnValue(new Promise(() => {}));
  const pending = load()();
  await jest.advanceTimersByTimeAsync(10_000);
  expect(await pending).toBeNull();
});
