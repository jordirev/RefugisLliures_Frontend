import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { MapCacheService } from '../../services/MapCacheService';
import type { Location } from '../../models';
import type { OfflineMapRepository } from '../types';

const MIN_ZOOM = 6;
const MAX_ZOOM = 14;

/** Mapa dels Pirineus desat al telèfon. */
export const deviceOfflineMap: OfflineMapRepository = {
  isAvailable: Platform.OS !== 'web',
  async status() {
    const { metadata, sizeInMB } = await MapCacheService.getCacheStatus();
    if (!metadata) return null;
    return { progress: metadata.totalTiles ? metadata.downloadedTiles / metadata.totalTiles : 0, isComplete: metadata.isComplete, downloadedAt: metadata.downloadDate, sizeMb: sizeInMB };
  },
  download: (onProgress, signal) =>
    MapCacheService.downloadTilesForArea(MapCacheService.PYRENEES_BOUNDS, MIN_ZOOM, MAX_ZOOM, (_done, _total, percentage) => onProgress(percentage / 100), undefined, signal),
  clear: () => MapCacheService.clearCache(),
  async readTile(z, x, y) {
    const file = new File(MapCacheService.getTileLocalPath({ z, x, y }));
    // El WebView no pot obrir `file://` des d'una pàgina https: la peça hi va com a text
    return file.exists ? `data:image/png;base64,${await file.base64()}` : null;
  },
  async listRefuges() {
    const refuges = (await MapCacheService.getOfflineRefuges()) ?? [];
    return refuges.map((refuge) => ({ ...refuge, condition: refuge.condition ?? undefined }) as unknown as Location);
  },
};
