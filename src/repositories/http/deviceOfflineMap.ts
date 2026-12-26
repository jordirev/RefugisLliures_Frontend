import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { contains, MAP_ZONES } from '../../config/mapZones';
import { MapCacheService } from '../../services/MapCacheService';
import type { Location } from '../../models';
import type { OfflineMapRepository } from '../types';

/** El mapa desat al telèfon, per zones. */
export const deviceOfflineMap: OfflineMapRepository = {
  isAvailable: Platform.OS !== 'web',
  async status() {
    const zones = Object.entries(await MapCacheService.getZones());
    const sizes = await MapCacheService.sizes(zones.map(([id]) => id));
    return Object.fromEntries(zones.map(([id, { done, total, isComplete, downloadedAt }]) => [id, { progress: total ? done / total : 0, isComplete, downloadedAt, sizeMb: sizes[id] }]));
  },
  tileCount: (zoneId) => MapCacheService.tilesOfZone(zoneId).length,
  download: (zoneId, onProgress, signal) => MapCacheService.downloadZone(zoneId, onProgress, signal),
  remove: (zoneId) => MapCacheService.removeZone(zoneId),
  async readTile(z, x, y) {
    const file = new File(MapCacheService.getTileLocalPath({ z, x, y }));
    // El WebView no pot obrir `file://` des d'una pàgina https: la peça hi va com a text
    return file.exists ? `data:image/png;base64,${await file.base64()}` : null;
  },
  async listRefuges() {
    const [refuges, records] = await Promise.all([MapCacheService.getOfflineRefuges(), MapCacheService.getZones()]);
    const zones = MAP_ZONES.filter(({ id }) => records[id]);
    return (refuges ?? [])
      .filter(({ coord }) => zones.some(({ bounds }) => contains(bounds, coord.lat, coord.long)))
      .map((refuge) => ({ ...refuge, condition: refuge.condition ?? undefined }) as unknown as Location);
  },
};
