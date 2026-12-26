/** El mapa desat al telèfon, tal com el veu la resta de l'app. */
import { File } from 'expo-file-system';
import { deviceOfflineMap } from '../../../repositories/http/deviceOfflineMap';
import { MapCacheService } from '../../../services/MapCacheService';

afterEach(() => jest.restoreAllMocks());
const zones = (records: Record<string, unknown>) => jest.spyOn(MapCacheService, 'getZones').mockResolvedValue(records as any);

it('diu què hi ha baixat de cada zona', async () => {
  zones({});
  expect(await deviceOfflineMap.status()).toEqual({});
  zones({ andorra: { done: 50, total: 200, isComplete: false, downloadedAt: null }, cadi: { done: 0, total: 0, isComplete: false, downloadedAt: null } });
  jest.spyOn(MapCacheService, 'sizes').mockResolvedValue({ andorra: 7, cadi: 0 });
  expect(await deviceOfflineMap.status()).toEqual({
    andorra: { progress: 0.25, isComplete: false, downloadedAt: null, sizeMb: 7 },
    cadi: { progress: 0, isComplete: false, downloadedAt: null, sizeMb: 0 },
  });
});

it('una peça va com a text, i si no hi és torna buit', async () => {
  (File.prototype as any).base64 = jest.fn().mockResolvedValue('QUJD');
  jest.spyOn(MapCacheService, 'getTileLocalPath').mockReturnValue('file://documents/8/1/2.png');
  expect(await deviceOfflineMap.readTile(8, 1, 2)).toBe('data:image/png;base64,QUJD');
  delete (File.prototype as any).base64;
});

it('només dona els refugis de les zones baixades', async () => {
  zones({ andorra: {} });
  const saved = jest.spyOn(MapCacheService, 'getOfflineRefuges').mockResolvedValue(null);
  expect(await deviceOfflineMap.listRefuges()).toEqual([]);
  saved.mockResolvedValue([
    { id: 'dins', name: 'Dins', condition: null, coord: { lat: 42.55, long: 1.6 } },
    { id: 'fora', name: 'Fora', condition: 2, coord: { lat: 42.8, long: 0.1 } },
  ]);
  expect(await deviceOfflineMap.listRefuges()).toEqual([expect.objectContaining({ id: 'dins', condition: undefined })]);
});
