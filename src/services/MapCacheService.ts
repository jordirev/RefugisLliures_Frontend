import { Directory, File, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAP_ZONES, WHOLE_MAP, type MapBounds } from '../config/mapZones';
import { logApi } from './fetchWithLog';
import { fetchAllRefuges } from './allRefuges';
import { serverStatus } from './serverStatus';

export interface TileCoord { x: number; y: number; z: number }
/** Què hi ha baixat d'una zona. `done` compta les peces que ja són al telèfon. */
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

/** De lluny, tots els Pirineus són poques peces i es comparteixen entre zones. De prop, només les de la zona. */
const FAR = { min: 6, max: 9 };
const NEAR = { min: 10, max: 14 };
const BATCH = 5;
const PAUSE_MS = 100;
const nameOf = ({ z, x, y }: TileCoord) => `${z}_${x}_${y}.png`;

/** Peces del mapa desades al telèfon, per zones. */
export class MapCacheService {
  private static readonly CACHE_DIR = `${Paths.document.uri}map_cache/`;
  private static readonly ZONES_KEY = 'map_cache_zones';
  /** El que es desava quan només es podien baixar els Pirineus sencers. */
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

  /** Baixa les peces que faltin d'una zona. `true` si les té totes. */
  static async downloadZone(zoneId: string, onProgress: (progress: number) => void, signal: AbortSignal): Promise<boolean> {
    const tiles = this.tilesOfZone(zoneId);
    // Sense la llista de refugis el mapa sortiria buit: no cal començar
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
      // Només s'espera pel servidor: en reprendre, el que ja hi és passa de seguida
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

  /** MB que ocupa cada zona. Les peces compartides compten a cadascuna. */
  static async sizes(zoneIds: readonly string[]): Promise<Record<string, number>> {
    const bytes = this.filesByName();
    return Object.fromEntries(zoneIds.map((id) => [id, this.tilesOfZone(id).reduce((sum, tile) => sum + (bytes.get(nameOf(tile))?.size ?? 0), 0) / 1024 ** 2]));
  }

  /** Treu una zona, però no les peces que també són d'una altra de baixada. Amb l'última se'n va tot. */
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

  /** Desa el bàsic de cada refugi: el que cal per veure la fitxa curta i filtrar sense connexió. */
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
      // Si ja n'hi havia de desats, la zona nova també els pot fer servir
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

  /** Qui havia baixat els Pirineus sencers, o a mitges, no ha de tornar a començar: es mira quines zones ja té. */
  private static async adoptWholeMap(): Promise<ZoneRecords> {
    const whole = await AsyncStorage.getItem(this.WHOLE_KEY);
    if (!whole) return {};
    const files = this.filesByName();
    const zones: ZoneRecords = {};
    for (const { id, bounds } of MAP_ZONES) {
      // Les de lluny no diuen res d'una zona: són les mateixes per a totes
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
