import NetInfo from '@react-native-community/netinfo';
import { ApiError, NO_NETWORK_CODE } from '../../../services/apiErrors';
import { PATIENCE, serverStatus } from '../../../services/serverStatus';

const internet = (isConnected: boolean, isInternetReachable: boolean | null) =>
  jest.spyOn(NetInfo, 'refresh').mockResolvedValue({ isConnected, isInternetReachable } as any);
const fail = () => serverStatus.watch(Promise.reject(new ApiError('tall', NO_NETWORK_CODE, 0))).catch(() => undefined);
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
let stop: () => void;

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { stop(); jest.useRealTimers(); });

it('si el servidor diu que no està bé, està caigut; en tornar, es nota sol', async () => {
  const isUp = jest.fn().mockResolvedValue(false);
  stop = serverStatus.start(isUp);
  await serverStatus.watch(Promise.resolve({ status: 503 }), ({ status }) => status >= 500);
  await pass(0);
  expect(serverStatus.get()).toBe('down');
  isUp.mockResolvedValue(true);
  await pass(15_000);
  expect(serverStatus.get()).toBe('ok');
});

it('sense connexió, o amb una wifi sense internet, no se\'n culpa el servidor', async () => {
  stop = serverStatus.start(() => Promise.reject(new Error('tall')));
  internet(false, false);
  await fail();
  await pass(0);
  expect(serverStatus.get()).toBe('offline');
  await serverStatus.watch(Promise.resolve('bé'));
  internet(true, false);
  await fail();
  await pass(60_000);
  expect(serverStatus.get()).toBe('offline');
});

it('un sol silenci pot ser un tall: cal que en siguin dos, i amb internet segur', async () => {
  stop = serverStatus.start(() => Promise.reject(new Error('tall')));
  internet(true, null);
  await fail();
  await pass(10_000);
  expect(serverStatus.get()).toBe('ok');
  internet(true, true);
  await pass(3_000);
  expect(serverStatus.get()).toBe('ok');
  await pass(3_000);
  expect(serverStatus.get()).toBe('down');
});

it('una petició que no acaba mai també fa comprovar el servidor, i un error de l\'app no', async () => {
  const isUp = jest.fn().mockResolvedValue(false);
  stop = serverStatus.start(isUp);
  await serverStatus.watch(Promise.reject(new ApiError('no', 'not_found', 404))).catch(() => undefined);
  await pass(1_000);
  expect(isUp).not.toHaveBeenCalled();
  void serverStatus.watch(new Promise(() => undefined));
  await pass(PATIENCE);
  expect(serverStatus.get()).toBe('down');
});

it('amb l\'app muntada dues vegades, quan marxa la sobrant es continua vigilant', async () => {
  const isUp = jest.fn().mockResolvedValue(false);
  const stopSpare = serverStatus.start(isUp);
  stop = serverStatus.start(isUp);
  stopSpare();
  await serverStatus.watch(Promise.resolve({ status: 503 }), ({ status }) => status >= 500);
  await pass(0);
  expect(serverStatus.get()).toBe('down');
  stop();
  expect(serverStatus.get()).toBe('ok');
  stop = () => undefined;
});
