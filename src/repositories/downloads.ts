import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { contains, MAP_ZONES } from '../config/mapZones';
import { ApiError } from '../services/apiErrors';
import type { ImageMetadata, Location } from '../models';
import { inParallel } from '../utils/inParallel';
import type { DownloadRepository, OfflineMapRepository, RefugeCopy, Repositories } from './types';

export interface CopyStore {
  isAvailable: boolean;
  readAll(): Promise<RefugeCopy[]>;
  read(id: string): Promise<RefugeCopy | null>;
  write(copy: RefugeCopy): Promise<void>;
  remove(id: string): Promise<void>;
  sizeMb(ids: readonly string[]): Promise<number>;
}

export const COPY_PHOTOS = 10;
export const ZONE_PHOTOS = 5;
export const MAX_COPIES = 20;
const PATIENCE_MS = 8000;

interface ZoneRefuges { done: number; total: number; sizeMb: number; isComplete: boolean }
const ZONES_KEY = 'zone_refuges';
const MAP_SHARE = 0.4;
const MAX_FAILURES = 5;

const readZones = async (): Promise<Record<string, ZoneRefuges>> => JSON.parse((await AsyncStorage.getItem(ZONES_KEY)) ?? '{}');
const writeZones = (zones: Record<string, ZoneRefuges>) => AsyncStorage.setItem(ZONES_KEY, JSON.stringify(zones));

const isPhoto = (media: ImageMetadata) => media.media_type !== 'video';

export function withPhotos(copy: RefugeCopy, uriOf: (media: ImageMetadata) => string | null): RefugeCopy {
  const pick = (list?: ImageMetadata[]) =>
    (list ?? []).flatMap((media) => {
      const uri = uriOf(media);
      return uri ? [{ ...media, url: uri, thumb_url: null }] : [];
    });
  return {
    ...copy,
    media: pick(copy.media),
    refuge: { ...copy.refuge, images_metadata: pick(copy.refuge.images_metadata) },
    experiences: copy.experiences.map((item) => ({ ...item, images_metadata: pick(item.images_metadata) })),
  };
}

const isOffline = async () => (await NetInfo.fetch()).isConnected === false;
async function withPatience<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const giveUp = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new ApiError('El servidor triga massa', 'timeout', 0)), PATIENCE_MS); });
  return Promise.race([work, giveUp]).finally(() => clearTimeout(timer));
}

export function withDownloads(remote: Omit<Repositories, 'downloads'>, store: CopyStore): Repositories {
  const copyOf = (id: string) => (store.isAvailable ? store.read(id).catch(() => null) : Promise.resolve(null));

  async function read<T>(id: string, ask: () => Promise<T>, pick: (copy: RefugeCopy) => T): Promise<T> {
    const copy = await copyOf(id);
    if (!copy) return ask();
    if (await isOffline()) return pick(copy);
    try {
      return (await withPatience(ask())) ?? pick(copy);
    } catch {
      return pick(copy);
    }
  }

  async function saveCopy(id: string, zoneId?: string) {
    const [refuge, experiences, doubts, media] = await Promise.all([
      remote.refuges.getById(id), remote.experiences.listByRefuge(id), remote.doubts.listByRefuge(id), remote.media.listByRefuge(id),
    ]);
    if (!refuge) throw new ApiError('No s\'ha pogut baixar el refugi', 'request_failed', 0);
    const newest = media.filter(isPhoto).sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at)).slice(0, zoneId ? ZONE_PHOTOS : COPY_PHOTOS);
    await store.write({ refuge, experiences, doubts, media: newest, savedAt: new Date().toISOString(), ...(zoneId ? { zoneId } : null) });
  }

  async function saveZone(zoneId: string, onProgress: (progress: number) => void, signal: AbortSignal): Promise<boolean> {
    const zone = MAP_ZONES.find(({ id }) => id === zoneId)!;
    const refuges = (await remote.offlineMap.listRefuges()).filter(({ coord }) => contains(zone.bounds, coord.lat, coord.long));
    let done = 0;
    let failed = 0;
    await inParallel(refuges, async ({ id }) => {
      const isSaved = !!(await copyOf(id)) || (await saveCopy(id, zoneId).then(() => true, () => false));
      if (isSaved) done += 1;
      else failed += 1;
      onProgress(done / refuges.length);
      return !signal.aborted && failed < MAX_FAILURES;
    });
    const isComplete = done === refuges.length;
    const own = (await store.readAll()).filter((copy) => copy.zoneId === zoneId).map(({ refuge }) => refuge.id);
    await writeZones({ ...(await readZones()), [zoneId]: { done, total: refuges.length, sizeMb: await store.sizeMb(own), isComplete } });
    return isComplete;
  }

  const offlineMap: OfflineMapRepository = {
    ...remote.offlineMap,
    async status() {
      const [zones, refuges] = await Promise.all([remote.offlineMap.status(), readZones()]);
      return Object.fromEntries(Object.entries(zones).map(([id, zone]) => {
        const { done = 0, total = 0, sizeMb = 0, isComplete = false } = refuges[id] ?? {};
        const progress = isComplete ? 1 : MAP_SHARE * zone.progress + (total ? ((1 - MAP_SHARE) * done) / total : 0);
        return [id, { ...zone, progress, sizeMb: zone.sizeMb + sizeMb, needsRefuges: zone.isComplete && !isComplete }];
      }));
    },
    async download(zoneId, onProgress, signal) {
      const hasMap = !!(await remote.offlineMap.status())[zoneId]?.isComplete
        || (await remote.offlineMap.download(zoneId, (progress) => onProgress(MAP_SHARE * progress), signal));
      return hasMap && !signal.aborted && saveZone(zoneId, (progress) => onProgress(MAP_SHARE + (1 - MAP_SHARE) * progress), signal);
    },
    async remove(zoneId) {
      const copies = await store.readAll();
      await Promise.all(copies.filter((copy) => copy.zoneId === zoneId).map(({ refuge }) => store.remove(refuge.id)));
      const { [zoneId]: removed, ...rest } = await readZones();
      if (removed) await writeZones(rest);
      await remote.offlineMap.remove(zoneId);
    },
  };

  const downloads: DownloadRepository = {
    isAvailable: store.isAvailable,
    limit: MAX_COPIES,
    list: async () => (await store.readAll()).sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    save: async (id) => saveCopy(id, (await copyOf(id))?.zoneId),
    remove: (id) => store.remove(id),
  };

  return {
    ...remote,
    downloads,
    offlineMap,
    refuges: {
      ...remote.refuges,
      async getById(id) {
        const refuge = await read<Location | null>(id, () => remote.refuges.getById(id), (copy) => copy.refuge);
        if (refuge || !(await isOffline())) return refuge;
        const onMap = (await remote.offlineMap.listRefuges().catch(() => [])).find((item) => item.id === id);
        if (!onMap) throw new ApiError('Sense connexió', 'network', 0);
        return onMap;
      },
    },
    experiences: { ...remote.experiences, listByRefuge: (id) => read(id, () => remote.experiences.listByRefuge(id), (copy) => copy.experiences) },
    doubts: { ...remote.doubts, listByRefuge: (id) => read(id, () => remote.doubts.listByRefuge(id), (copy) => copy.doubts) },
    media: { ...remote.media, listByRefuge: (id) => read(id, () => remote.media.listByRefuge(id), (copy) => copy.media) },
  };
}
