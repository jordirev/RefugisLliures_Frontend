import { Directory, File, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAP_ZONES, WHOLE_MAP, type MapBounds } from '../config/mapZones';
import { logApi } from './fetchWithLog';
import { fetchAllRefuges } from './allRefuges';
import { serverStatus } from './serverStatus';

export interface TileCoord { x: number; y: number; z: number }
export interface ZoneRecord { done: number; total: number; isComplete: boolean; downloadedAt: string | null }
type ZoneRecords = Record<string, ZoneRecord>;

interface BasicRefugeInfo {
  id: string;
  name: string;
  surname?: string | null;
  coord: { lat: number; long: number };
  geohash?: string | null;
  type?: string;
  altitude?: number | null;
  places?: number | null;
  condition?: number | null;
  region?: string | null;
  departement?: string | null;
}

const FAR = { min: 6, max: 9 };
const NEAR = { min: 10, max: 14 };
const BATCH = 5;
const PAUSE_MS = 100;
const nameOf = ({ z, x, y }: TileCoord) => `${z}_${x}_${y}.png`;

export class MapCacheService {
  private static readonly CACHE_DIR = `${Paths.document.uri}map_cache/`;
  private static readonly ZONES_KEY = 'map_cache_zones';
  private static readonly WHOLE_KEY = 'map_cache_metadata';
  private static readonly REFUGES_KEY = 'map_cache_refuges';
  private static readonly TILE_SERVER = 'https://a.tile.opentopomap.org';

  static coordsToTile(lat: number, lon: number, zoom: number): TileCoord {
    const side = 2 ** zoom;
    const angle = (lat * Math.PI) / 180;
    return { x: Math.floor(((lon + 180) / 360) * side), y: Math.floor(((1 - Math.log(Math.tan(angle) + 1 / Math.cos(angle)) / Math.PI) / 2) * side), z: zoom };
  }

  static getTilesForBounds(bounds: MapBounds, minZoom: number, maxZoom: number): TileCoord[] {
    const tiles: TileCoord[] = [];
    for (let z = minZoom; z <= maxZoom; z++) {
      const from = this.coordsToTile(bounds.north, bounds.west, z);
      const to = this.coordsToTile(bounds.south, bounds.east, z);
      for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) tiles.push({ x, y, z });
    }
    return tiles;
  }

  static tilesOfZone(zoneId: string): TileCoord[] {
    const zone = MAP_ZONES.find(({ id }) => id === zoneId);
    if (!zone) throw new Error(`Zona de mapa desconeguda: ${zoneId}`);
    return [...this.getTilesForBounds(WHOLE_MAP, FAR.min, FAR.max), ...this.getTilesForBounds(zone.bounds, NEAR.min, NEAR.max)];
  }

  static getTileLocalPath(tile: TileCoord): string {
    return `${this.CACHE_DIR}${nameOf(tile)}`;
  }

  static async downloadTile(tile: TileCoord): Promise<boolean> {
    const file = new File(this.getTileLocalPath(tile));
    try {
      if (file.exists) return true;
      await File.downloadFileAsync(`${this.TILE_SERVER}/${tile.z}/${tile.x}/${tile.y}.png`, file);
      return file.exists && file.size > 0;
    } catch (error) {
      logApi('ERROR', `Error downloading tile ${tile.z}/${tile.x}/${tile.y}: ${error}`);
      return false;
    }
  }

  static async downloadZone(zoneId: string, onProgress: (progress: number) => void, signal: AbortSignal): Promise<boolean> {
    const tiles = this.tilesOfZone(zoneId);
    if (!(await this.downloadRefuges())) return false;
    const folder = new Directory(this.CACHE_DIR);
    if (!folder.exists) folder.create({ intermediates: true });
    let done = 0;
    let seen = 0;
    const record = (isComplete: boolean) => this.setZone(zoneId, { done, total: tiles.length, isComplete, downloadedAt: new Date().toISOString() });
    await record(false);
    for (let index = 0; index < tiles.length && !signal.aborted; index += BATCH) {
      const batch = tiles.slice(index, index + BATCH);
      const already = batch.every((tile) => new File(this.getTileLocalPath(tile)).exists);
      done += (await Promise.all(batch.map((tile) => this.downloadTile(tile)))).filter(Boolean).length;
      seen += batch.length;
      onProgress(seen / tiles.length);
      if (!already) {
        await record(false);
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      }
    }
    const isComplete = done === tiles.length;
    await record(isComplete);
    return isComplete;
  }

  static async getZones(): Promise<ZoneRecords> {
    const saved = await AsyncStorage.getItem(this.ZONES_KEY);
    return saved ? JSON.parse(saved) : this.adoptWholeMap();
  }

  static async sizes(zoneIds: readonly string[]): Promise<Record<string, number>> {
    const bytes = this.filesByName();
    return Object.fromEntries(zoneIds.map((id) => [id, this.tilesOfZone(id).reduce((sum, tile) => sum + (bytes.get(nameOf(tile))?.size ?? 0), 0) / 1024 ** 2]));
  }

  static async removeZone(zoneId: string): Promise<void> {
    const { [zoneId]: removed, ...rest } = await this.getZones();
    if (!removed) return;
    const others = Object.keys(rest);
    if (!others.length) return this.clearCache();
    const kept = new Set(others.flatMap((id) => this.tilesOfZone(id).map(nameOf)));
    const files = this.filesByName();
    for (const tile of this.tilesOfZone(zoneId)) {
      if (!kept.has(nameOf(tile))) files.get(nameOf(tile))?.delete();
    }
    await AsyncStorage.setItem(this.ZONES_KEY, JSON.stringify(rest));
  }

  static async clearCache(): Promise<void> {
    const folder = new Directory(this.CACHE_DIR);
    if (folder.exists) folder.delete();
    await Promise.all([this.ZONES_KEY, this.WHOLE_KEY, this.REFUGES_KEY].map((key) => AsyncStorage.removeItem(key)));
  }

  static async downloadRefuges(): Promise<boolean> {
    try {
      const refuges = await serverStatus.watch(fetchAllRefuges((url) => fetch(url)));
      const basic: BasicRefugeInfo[] = refuges.map((refuge: any) => ({
        id: refuge.id,
        name: refuge.name,
        surname: refuge.surname || null,
        coord: { lat: refuge.coord?.lat || 0, long: refuge.coord?.long || 0 },
        geohash: refuge.geohash || null,
        type: refuge.type,
        altitude: refuge.altitude,
        places: refuge.places,
        condition: refuge.condition,
        region: refuge.region,
        departement: refuge.departement,
      }));
      await AsyncStorage.setItem(this.REFUGES_KEY, JSON.stringify(basic));
      return true;
    } catch (error) {
      logApi('ERROR', `Error downloading refuges: ${error}`);
      return (await this.getOfflineRefuges()) !== null;
    }
  }

  static async getOfflineRefuges(): Promise<BasicRefugeInfo[] | null> {
    const saved = await AsyncStorage.getItem(this.REFUGES_KEY);
    return saved ? JSON.parse(saved) : null;
  }

  private static filesByName(): Map<string, File> {
    const folder = new Directory(this.CACHE_DIR);
    if (!folder.exists) return new Map();
    return new Map(folder.list().filter((entry): entry is File => entry instanceof File).map((file) => [file.name, file]));
  }

  private static async setZone(zoneId: string, record: ZoneRecord): Promise<void> {
    await AsyncStorage.setItem(this.ZONES_KEY, JSON.stringify({ ...(await this.getZones()), [zoneId]: record }));
  }

  private static async adoptWholeMap(): Promise<ZoneRecords> {
    const whole = await AsyncStorage.getItem(this.WHOLE_KEY);
    if (!whole) return {};
    const files = this.filesByName();
    const zones: ZoneRecords = {};
    for (const { id, bounds } of MAP_ZONES) {
      if (!this.getTilesForBounds(bounds, NEAR.min, NEAR.max).some((tile) => files.has(nameOf(tile)))) continue;
      const tiles = this.tilesOfZone(id);
      const done = tiles.filter((tile) => files.has(nameOf(tile))).length;
      zones[id] = { done, total: tiles.length, isComplete: done === tiles.length, downloadedAt: JSON.parse(whole).downloadDate ?? null };
    }
    await AsyncStorage.setItem(this.ZONES_KEY, JSON.stringify(zones));
    await AsyncStorage.removeItem(this.WHOLE_KEY);
    return zones;
  }
}
