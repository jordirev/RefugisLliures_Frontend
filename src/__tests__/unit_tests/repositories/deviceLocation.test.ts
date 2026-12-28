import * as ExpoLocation from 'expo-location';
import { deviceLocation } from '../../../repositories/http/deviceLocation';

const NOW = 1_800_000_000_000;
const at = (latitude: number, minutesAgo = 0) => ({ coords: { latitude, longitude: 0.6, accuracy: 9 }, timestamp: NOW - minutesAgo * 60_000 }) as ExpoLocation.LocationObject;
const permission = (status: string) => jest.spyOn(ExpoLocation, 'requestForegroundPermissionsAsync').mockResolvedValue({ status } as any);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  permission('granted');
  settings(async () => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const known = (position: ExpoLocation.LocationObject | null) => { (ExpoLocation as any).getLastKnownPositionAsync = jest.fn().mockResolvedValue(position); };
const current = (answer: () => Promise<any>) => { (ExpoLocation as any).getCurrentPositionAsync = jest.fn(answer); };
const settings = (answer: () => Promise<void>) => { (ExpoLocation as any).enableNetworkProviderAsync = jest.fn(answer); };
const never = () => new Promise<never>(() => undefined);
const services = (on: boolean) => { (ExpoLocation as any).hasServicesEnabledAsync = jest.fn().mockResolvedValue(on); };

it.each([['getCurrent', deviceLocation.getCurrent], ['getExact', deviceLocation.getExact]] as const)('%s: acabat de donar el permís, Android encara no té cap posició i es torna a demanar', async (_name, ask) => {
  let calls = 0;
  current(async () => { calls += 1; if (calls < 3) throw new Error('Current location is unavailable'); return at(42.5); });
  known(null);
  services(true);
  const answer = ask();
  await jest.advanceTimersByTimeAsync(2_000);
  expect(await answer).toMatchObject({ latitude: 42.5, longitude: 0.6 });
  expect(ExpoLocation.enableNetworkProviderAsync).toHaveBeenCalledTimes(1);
  expect((ExpoLocation.getCurrentPositionAsync as jest.Mock).mock.calls.map(([options]) => options.mayShowUserSettingsDialog)).toEqual([false, false, false]);
});

it('acabada d’encendre la ubicació, Android encara diu que és apagada i es continua buscant', async () => {
  let calls = 0;
  current(async () => { calls += 1; if (calls < 3) throw new Error('Current location is unavailable'); return at(42.5); });
  known(null);
  services(false);
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(2_000);
  expect(await answer).toEqual({ latitude: 42.5, longitude: 0.6 });
});

it('el temps que es triga a respondre el diàleg no es descompta de la cerca', async () => {
  settings(() => new Promise((resolve) => { setTimeout(resolve, 20_000); }));
  current(() => new Promise((resolve) => { setTimeout(() => resolve(at(42.5)), 10_000); }));
  known(null);
  services(true);
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(30_000);
  expect(await answer).toEqual({ latitude: 42.5, longitude: 0.6 });
});

it('sense cap posició coneguda, el primer cop s’espera més de 15 segons', async () => {
  current(() => new Promise((resolve) => { setTimeout(() => resolve(at(42.5)), 25_000); }));
  known(null);
  services(true);
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(25_000);
  expect(await answer).toEqual({ latitude: 42.5, longitude: 0.6 });
});

it('si el mòbil no troba res, al cap de 40 segons deixa de buscar', async () => {
  current(never);
  known(null);
  services(true);
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(40_000);
  expect(await answer).toBeNull();
  await jest.advanceTimersByTimeAsync(5_000);
  expect(ExpoLocation.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
});

it('un diàleg que no respon mai no deixa el botó encallat', async () => {
  settings(never);
  current(async () => at(42.5));
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(60_000);
  expect(await answer).toEqual({ latitude: 42.5, longitude: 0.6 });
});

it('si es diu que no al diàleg però el GPS és encès, es busca igualment', async () => {
  settings(async () => { throw new Error('unsatisfied'); });
  let calls = 0;
  current(async () => { calls += 1; if (calls < 2) throw new Error('Current location is unavailable'); return at(42.5); });
  known(null);
  services(true);
  const answer = deviceLocation.getCurrent();
  await jest.advanceTimersByTimeAsync(1_000);
  expect(await answer).toEqual({ latitude: 42.5, longitude: 0.6 });
});

it('si es diu que no a encendre la ubicació no insisteix', async () => {
  settings(async () => { throw new Error('unsatisfied'); });
  current(async () => { throw new Error('off'); });
  known(null);
  services(false);
  expect(await deviceLocation.getCurrent()).toBeNull();
  expect(ExpoLocation.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
});

it('dona la posició d’ara amb el seu marge d’error', async () => {
  current(async () => at(42.5));
  expect(await deviceLocation.getExact()).toEqual({ latitude: 42.5, longitude: 0.6, accuracy: 9, minutesOld: 0 });
});

it('si el GPS no respon, al cap de 15 segons dona l’última i diu quant fa', async () => {
  current(() => new Promise(() => undefined));
  known(at(42.7, 14));
  const answer = deviceLocation.getExact();
  await jest.advanceTimersByTimeAsync(15_000);
  expect(await answer).toMatchObject({ latitude: 42.7, minutesOld: 14 });
});

it('si el GPS falla i la ubicació és apagada no cal esperar', async () => {
  settings(async () => { throw new Error('unsatisfied'); });
  current(async () => { throw new Error('gps'); });
  known(null);
  services(false);
  expect(await deviceLocation.getExact()).toBeNull();
});

it('sense permís no demana res al GPS', async () => {
  permission('denied');
  current(async () => at(42.5));
  expect(await deviceLocation.getExact()).toBeNull();
  expect(ExpoLocation.enableNetworkProviderAsync).not.toHaveBeenCalled();
  expect(ExpoLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
});
