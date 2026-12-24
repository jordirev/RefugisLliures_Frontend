/** El mapa desat al telèfon, tal com el veu la resta de l'app. */
import { File } from 'expo-file-system';
import { deviceOfflineMap } from '../../../repositories/http/deviceOfflineMap';
import { MapCacheService } from '../../../services/MapCacheService';

afterEach(() => jest.restoreAllMocks());
const status = (metadata: unknown) => jest.spyOn(MapCacheService, 'getCacheStatus').mockResolvedValue({ metadata, sizeInMB: 71 } as any);

it('diu quant n\'hi ha de baixat, o que no n\'hi ha', async () => {
  status(null);
  expect(await deviceOfflineMap.status()).toBeNull();
  status({ totalTiles: 200, downloadedTiles: 50, isComplete: false, downloadDate: null });
  expect(await deviceOfflineMap.status()).toEqual({ progress: 0.25, isComplete: false, downloadedAt: null, sizeMb: 71 });
  status({ totalTiles: 0, downloadedTiles: 0, isComplete: false, downloadDate: null });
  expect((await deviceOfflineMap.status())!.progress).toBe(0);
});

it('baixa els Pirineus i passa el progrés de zero a u', async () => {
  const download = jest.spyOn(MapCacheService, 'downloadTilesForArea').mockImplementation(async (...args: any[]) => { args[3](1, 2, 50); return true; });
  const onProgress = jest.fn();
  const { signal } = new AbortController();
  expect(await deviceOfflineMap.download(onProgress, signal)).toBe(true);
  expect(onProgress).toHaveBeenCalledWith(0.5);
  expect(download.mock.calls[0][0]).toBe(MapCacheService.PYRENEES_BOUNDS);
  expect(download.mock.calls[0].at(-1)).toBe(signal);
  const clear = jest.spyOn(MapCacheService, 'clearCache').mockResolvedValue(undefined as any);
  await deviceOfflineMap.clear();
  expect(clear).toHaveBeenCalled();
});

it('una peça va com a text, i si no hi és torna buit', async () => {
  (File.prototype as any).base64 = jest.fn().mockResolvedValue('QUJD');
  jest.spyOn(MapCacheService, 'getTileLocalPath').mockReturnValue('file://documents/8/1/2.png');
  expect(await deviceOfflineMap.readTile(8, 1, 2)).toBe('data:image/png;base64,QUJD');
  delete (File.prototype as any).base64;
});

it('els refugis desats, encara que no n\'hi hagi cap', async () => {
  const saved = jest.spyOn(MapCacheService, 'getOfflineRefuges').mockResolvedValue(null as any);
  expect(await deviceOfflineMap.listRefuges()).toEqual([]);
  saved.mockResolvedValue([{ id: 'a', condition: null }] as any);
  expect(await deviceOfflineMap.listRefuges()).toEqual([{ id: 'a', condition: undefined }]);
});
