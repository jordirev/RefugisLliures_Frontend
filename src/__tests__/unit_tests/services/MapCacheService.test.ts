/** El mapa baixat per zones: què es baixa, què es reprèn i què es treu. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAP_ZONES, zoneAt } from '../../../config/mapZones';
import { fetchAllRefuges } from '../../../services/allRefuges';
import { MapCacheService } from '../../../services/MapCacheService';

/** Els fitxers del telèfon, en memòria. */
const mockFiles = new Map<string, number>();
const mockDownload = jest.fn();
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(uri: string) { this.uri = uri; }
    get name() { return this.uri.split('/').at(-1)!; }
    get exists() { return mockFiles.has(this.uri); }
    get size() { return mockFiles.get(this.uri) ?? 0; }
    delete() { mockFiles.delete(this.uri); }
    static downloadFileAsync(url: string, file: File) { return mockDownload(url, file.uri); }
  }
  class Directory {
    exists = true;
    create() { return undefined; }
    delete() { mockFiles.clear(); }
    list() { return [...mockFiles.keys()].map((uri) => new File(uri)); }
  }
  return { File, Directory, Paths: { document: { uri: 'file://documents/' } } };
});
jest.mock('../../../services/fetchWithLog', () => ({ logApi: jest.fn() }));
jest.mock('../../../services/allRefuges', () => ({ fetchAllRefuges: jest.fn() }));

const refuges = fetchAllRefuges as jest.Mock;
const go = () => new AbortController().signal;
const save = (tiles: ReturnType<typeof MapCacheService.tilesOfZone>) => tiles.forEach((tile) => mockFiles.set(MapCacheService.getTileLocalPath(tile), 1024));
const has = (tile: { x: number; y: number; z: number }) => mockFiles.has(MapCacheService.getTileLocalPath(tile));

beforeEach(async () => {
  mockFiles.clear();
  await AsyncStorage.clear();
  mockDownload.mockReset().mockImplementation(async (_url, uri) => { mockFiles.set(uri, 1024); });
  refuges.mockReset().mockResolvedValue([{ id: 'a', name: 'A', coord: { lat: 42.5, long: 1.5 }, extra: 'no cal' }]);
  // Les pauses entre lots no han d'allargar la prova
  jest.spyOn(global, 'setTimeout').mockImplementation(((run: () => void) => { queueMicrotask(run); return 0; }) as any);
});
afterEach(() => jest.restoreAllMocks());

it('les zones no se solapen ni deixen forats entre elles', () => {
  const at = (lat: number, lng: number) => MAP_ZONES.filter(({ bounds }) => lng >= bounds.west && lng < bounds.east && lat >= bounds.south && lat < bounds.north).length;
  for (let lng = -0.9; lng < 2.6; lng += 0.05) for (let lat = 42.61; lat < 43.1; lat += 0.05) expect([lat, lng, at(lat, lng)]).toEqual([lat, lng, 1]);
  expect(zoneAt(42.63, 0.65)?.id).toBe('maladeta');
  expect(zoneAt(41.4, 2.2)).toBeUndefined();
});

it('una coordenada dona la seva peça', () => {
  expect(MapCacheService.coordsToTile(42.63, 0.65, 10)).toEqual({ x: 513, y: 377, z: 10 });
  expect(MapCacheService.coordsToTile(0, -180, 1)).toEqual({ x: 0, y: 1, z: 1 });
});

it('baixa una zona sencera, i només aquella', async () => {
  const progress: number[] = [];
  expect(await MapCacheService.downloadZone('andorra', (value) => progress.push(value), go())).toBe(true);
  const tiles = MapCacheService.tilesOfZone('andorra');
  expect(mockDownload).toHaveBeenCalledTimes(tiles.length);
  expect(tiles.length).toBeLessThan(600);
  expect(progress.at(-1)).toBe(1);
  expect(await MapCacheService.getZones()).toEqual({ andorra: { done: tiles.length, total: tiles.length, isComplete: true, downloadedAt: expect.any(String) } });
  expect((await MapCacheService.sizes(['andorra'])).andorra).toBeCloseTo(tiles.length / 1024);
  expect(await MapCacheService.getOfflineRefuges()).toEqual([expect.not.objectContaining({ extra: 'no cal' })]);
});

it('si s\'atura, en reprendre només demana el que faltava', async () => {
  const controller = new AbortController();
  expect(await MapCacheService.downloadZone('andorra', (value) => { if (value > 0.5) controller.abort(); }, controller.signal)).toBe(false);
  const first = mockDownload.mock.calls.length;
  const total = MapCacheService.tilesOfZone('andorra').length;
  expect((await MapCacheService.getZones()).andorra).toMatchObject({ done: first, isComplete: false });
  expect(await MapCacheService.downloadZone('andorra', jest.fn(), go())).toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(total);
});

it('una peça que falla, o que arriba buida, no deixa donar la zona per acabada', async () => {
  mockDownload.mockRejectedValueOnce(new Error('xarxa')).mockImplementationOnce(async (_url, uri) => { mockFiles.set(uri, 0); });
  expect(await MapCacheService.downloadZone('andorra', jest.fn(), go())).toBe(false);
  expect((await MapCacheService.getZones()).andorra).toMatchObject({ done: MapCacheService.tilesOfZone('andorra').length - 2, isComplete: false });
});

it('sense la llista de refugis ni es comença, si no és que ja n\'hi havia', async () => {
  refuges.mockRejectedValue(new Error('500'));
  expect(await MapCacheService.downloadZone('andorra', jest.fn(), go())).toBe(false);
  expect(mockDownload).not.toHaveBeenCalled();
  expect(await MapCacheService.getZones()).toEqual({});
  refuges.mockResolvedValueOnce([]);
  await MapCacheService.downloadRefuges();
  expect(await MapCacheService.downloadZone('andorra', jest.fn(), go())).toBe(true);
});

it('treure una zona respecta les peces de les veïnes, i amb l\'última se\'n va tot', async () => {
  await MapCacheService.downloadZone('andorra', jest.fn(), go());
  await MapCacheService.downloadZone('carlit', jest.fn(), go());
  await MapCacheService.removeZone('andorra');
  expect(MapCacheService.tilesOfZone('carlit').every(has)).toBe(true);
  expect(MapCacheService.tilesOfZone('andorra').every(has)).toBe(false);
  expect(Object.keys(await MapCacheService.getZones())).toEqual(['carlit']);
  await MapCacheService.removeZone('carlit');
  expect(mockFiles.size).toBe(0);
  expect(await MapCacheService.getZones()).toEqual({});
  expect(await MapCacheService.getOfflineRefuges()).toBeNull();
});

it('qui havia baixat el mapa sencer d\'abans conserva les zones que ja té', async () => {
  await AsyncStorage.setItem('map_cache_metadata', JSON.stringify({ downloadDate: '2026-11-02T10:00:00Z', isComplete: false }));
  const half = MapCacheService.tilesOfZone('nuria');
  save(MapCacheService.tilesOfZone('andorra'));
  save(half.slice(0, half.length - 10));
  const zones = await MapCacheService.getZones();
  expect(zones.andorra).toMatchObject({ isComplete: true, downloadedAt: '2026-11-02T10:00:00Z' });
  expect(zones.nuria).toMatchObject({ isComplete: false, done: half.length - 10 });
  expect(zones.baztan).toBeUndefined();
});

it('una zona que no existeix és un error, no una baixada buida', () => {
  expect(() => MapCacheService.tilesOfZone('marte')).toThrow();
});
