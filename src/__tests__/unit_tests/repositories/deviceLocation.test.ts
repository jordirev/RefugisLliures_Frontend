/** La posició per a emergències: no es pot quedar esperant el GPS ni fer passar per nova una d'antiga. */
import * as ExpoLocation from 'expo-location';
import { deviceLocation } from '../../../repositories/http/deviceLocation';

const NOW = 1_800_000_000_000;
const at = (latitude: number, minutesAgo = 0) => ({ coords: { latitude, longitude: 0.6, accuracy: 9 }, timestamp: NOW - minutesAgo * 60_000 }) as ExpoLocation.LocationObject;
const permission = (status: string) => jest.spyOn(ExpoLocation, 'requestForegroundPermissionsAsync').mockResolvedValue({ status } as any);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  permission('granted');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const known = (position: ExpoLocation.LocationObject | null) => { (ExpoLocation as any).getLastKnownPositionAsync = jest.fn().mockResolvedValue(position); };
const current = (answer: () => Promise<any>) => { (ExpoLocation as any).getCurrentPositionAsync = jest.fn(answer); };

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

it('si el GPS falla no cal esperar', async () => {
  current(async () => { throw new Error('gps'); });
  known(null);
  expect(await deviceLocation.getExact()).toBeNull();
});

it('sense permís no demana res al GPS', async () => {
  permission('denied');
  current(async () => at(42.5));
  expect(await deviceLocation.getExact()).toBeNull();
  expect(ExpoLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
});
