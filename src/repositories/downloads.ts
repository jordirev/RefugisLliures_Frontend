/**
 * Refugis baixats: una còpia sencera de cada un al telèfon, per veure'l sense connexió.
 *
 * `withDownloads` embolcalla les lectures d'un refugi: mana sempre el servidor, i si no
 * contesta i el refugi és baixat, surt la còpia. Les pantalles no han de saber d'on ve.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { contains, MAP_ZONES } from '../config/mapZones';
import { ApiError } from '../services/apiErrors';
import { readList, type RefugeLists } from '../services/profileCopy';
import type { ImageMetadata, Location } from '../models';
import { inParallel } from '../utils/inParallel';
import type { DownloadRepository, OfflineMapRepository, RefugeCopy, Repositories } from './types';

/** On es desen les còpies: fitxers al telèfon, o memòria amb les dades de prova. */
export interface CopyStore {
  isAvailable: boolean;
  readAll(): Promise<RefugeCopy[]>;
  read(id: string): Promise<RefugeCopy | null>;
  write(copy: RefugeCopy): Promise<void>;
  remove(id: string): Promise<void>;
  /** MB que ocupen al telèfon. */
  sizeMb(ids: readonly string[]): Promise<number>;
}

/** Les fotos ocupen gairebé tot l'espai d'una còpia: només les més noves, i cap vídeo. */
export const COPY_PHOTOS = 10;
/** Una zona té desenes de refugis: menys fotos de cadascun. */
export const ZONE_PHOTOS = 5;
/** Amb les fotos, una còpia pot arribar a uns 10 MB: el conjunt no passa d'uns 200. */
export const MAX_COPIES = 20;
/** Amb molt mala cobertura, una petició pot trigar minuts. Si hi ha còpia, no cal esperar-la. */
const PATIENCE_MS = 8000;

/** Què hi ha baixat dels refugis d'una zona. Una zona sense registre només té el mapa. */
interface ZoneRefuges { done: number; total: number; sizeMb: number; isComplete: boolean }
const ZONES_KEY = 'zone_refuges';
/** La part de la barra que és del mapa; la resta és dels refugis. */
const MAP_SHARE = 0.4;
/** Si en fallen uns quants, segurament no hi ha connexió: no cal provar la resta. */
const MAX_FAILURES = 5;

const readZones = async (): Promise<Record<string, ZoneRefuges>> => JSON.parse((await AsyncStorage.getItem(ZONES_KEY)) ?? '{}');
const writeZones = (zones: Record<string, ZoneRefuges>) => AsyncStorage.setItem(ZONES_KEY, JSON.stringify(zones));

const isPhoto = (media: ImageMetadata) => media.media_type !== 'video';

/** Deixa només les fotos que hi ha a la còpia, amb l'adreça que digui `uriOf`. */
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

  /** Una llista de Desats: la del servidor o, si no contesta, l'última que es va veure. */
  async function readSaved<K extends keyof RefugeLists>(list: K, uid: string, ask: () => Promise<RefugeLists[K]>): Promise<RefugeLists[K]> {
    const saved = await readList(list, uid);
    if (!saved) return ask();
    if (await isOffline()) return saved;
    return withPatience(ask()).catch(() => saved);
  }

  /** Els refugis visitats i preferits de qui ha entrat, tal com sortien l'última vegada. */
  async function listSaved(): Promise<Location[]> {
    const uid = remote.session.currentUser()?.uid;
    if (!uid) return [];
    const [favourites, visited] = await Promise.all([readList('favourites', uid), readList('visited', uid)]);
    return [...(favourites ?? []), ...(visited ?? []).map(({ refuge }) => refuge)];
  }

  async function saveCopy(id: string, zoneId?: string) {
    const [refuge, experiences, doubts, media] = await Promise.all([
      remote.refuges.getById(id), remote.experiences.listByRefuge(id), remote.doubts.listByRefuge(id), remote.media.listByRefuge(id),
    ]);
    if (!refuge) throw new ApiError('No s\'ha pogut baixar el refugi', 'request_failed', 0);
    const newest = media.filter(isPhoto).sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at)).slice(0, zoneId ? ZONE_PHOTOS : COPY_PHOTOS);
    await store.write({ refuge, experiences, doubts, media: newest, savedAt: new Date().toISOString(), ...(zoneId ? { zoneId } : null) });
  }

  /** Baixa la fitxa sencera dels refugis de la zona que encara no en tenen cap còpia. `true` si ja hi són tots. */
  async function saveZone(zoneId: string, onProgress: (progress: number) => void, signal: AbortSignal): Promise<boolean> {
    const zone = MAP_ZONES.find(({ id }) => id === zoneId)!;
    const refuges = (await remote.offlineMap.listRefuges()).filter(({ coord }) => contains(zone.bounds, coord.lat, coord.long));
    let done = 0;
    let failed = 0;
    await inParallel(refuges, async ({ id }) => {
      // Un refugi baixat tot sol ja té més fotos: no es toca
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
    async listRefuges() {
      const [onMap, saved] = await Promise.all([remote.offlineMap.listRefuges().catch(() => []), listSaved()]);
      return [...new Map([...onMap, ...saved].map((refuge) => [refuge.id, refuge])).values()];
    },
    async status() {
      const [zones, refuges] = await Promise.all([remote.offlineMap.status(), readZones()]);
      return Object.fromEntries(Object.entries(zones).map(([id, zone]) => {
        const { done = 0, total = 0, sizeMb = 0, isComplete = false } = refuges[id] ?? {};
        const progress = isComplete ? 1 : MAP_SHARE * zone.progress + (total ? ((1 - MAP_SHARE) * done) / total : 0);
        return [id, { ...zone, progress, sizeMb: zone.sizeMb + sizeMb, needsRefuges: zone.isComplete && !isComplete }];
      }));
    },
    async download(zoneId, onProgress, signal) {
      // Amb el mapa sencer només falten els refugis: tornar-lo a repassar el deixaria a mitges si s'atura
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
    // Posar al dia una còpia d'una zona no la converteix en una de baixada tota sola
    save: async (id) => saveCopy(id, (await copyOf(id))?.zoneId),
    remove: (id) => store.remove(id),
  };

  return {
    ...remote,
    downloads,
    offlineMap,
    users: {
      ...remote.users,
      listFavourites: (uid) => readSaved('favourites', uid, async () => (await remote.users.listFavourites(uid)) ?? []),
      listVisitedWithDates: (uid) => readSaved('visited', uid, () => remote.users.listVisitedWithDates(uid)),
    },
    refuges: {
      ...remote.refuges,
      async getById(id) {
        const refuge = await read<Location | null>(id, () => remote.refuges.getById(id), (copy) => copy.refuge);
        if (refuge || !(await isOffline())) return refuge;
        // El mapa baixat i les llistes de Desats porten la fitxa bàsica: val més això que res
        const known = (await offlineMap.listRefuges()).find((item) => item.id === id);
        // El servei torna `null` tant si no existeix com si no hi ha xarxa: sense xarxa és un error, no un refugi que falta
        if (!known) throw new ApiError('Sense connexió', 'network', 0);
        return known;
      },
    },
    experiences: { ...remote.experiences, listByRefuge: (id) => read(id, () => remote.experiences.listByRefuge(id), (copy) => copy.experiences) },
    doubts: { ...remote.doubts, listByRefuge: (id) => read(id, () => remote.doubts.listByRefuge(id), (copy) => copy.doubts) },
    media: { ...remote.media, listByRefuge: (id) => read(id, () => remote.media.listByRefuge(id), (copy) => copy.media) },
  };
}
