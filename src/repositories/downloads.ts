/**
 * Refugis baixats: una còpia sencera de cada un al telèfon, per veure'l sense connexió.
 *
 * `withDownloads` embolcalla les lectures d'un refugi: mana sempre el servidor, i si no
 * contesta i el refugi és baixat, surt la còpia. Les pantalles no han de saber d'on ve.
 */
import NetInfo from '@react-native-community/netinfo';
import { ApiError } from '../services/apiErrors';
import type { ImageMetadata, Location } from '../models';
import type { DownloadRepository, RefugeCopy, Repositories } from './types';

/** On es desen les còpies: fitxers al telèfon, o memòria amb les dades de prova. */
export interface CopyStore {
  isAvailable: boolean;
  readAll(): Promise<RefugeCopy[]>;
  read(id: string): Promise<RefugeCopy | null>;
  write(copy: RefugeCopy): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Les fotos ocupen gairebé tot l'espai d'una còpia: només les més noves, i cap vídeo. */
export const COPY_PHOTOS = 10;
/** Amb les fotos, una còpia pot arribar a uns 10 MB: el conjunt no passa d'uns 200. */
export const MAX_COPIES = 20;
/** Amb molt mala cobertura, una petició pot trigar minuts. Si hi ha còpia, no cal esperar-la. */
const PATIENCE_MS = 8000;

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

  const downloads: DownloadRepository = {
    isAvailable: store.isAvailable,
    limit: MAX_COPIES,
    list: async () => (await store.readAll()).sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    async save(id) {
      const [refuge, experiences, doubts, media] = await Promise.all([
        remote.refuges.getById(id), remote.experiences.listByRefuge(id), remote.doubts.listByRefuge(id), remote.media.listByRefuge(id),
      ]);
      if (!refuge) throw new ApiError('No s\'ha pogut baixar el refugi', 'request_failed', 0);
      const newest = media.filter(isPhoto).sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at)).slice(0, COPY_PHOTOS);
      await store.write({ refuge, experiences, doubts, media: newest, savedAt: new Date().toISOString() });
    },
    remove: (id) => store.remove(id),
  };

  return {
    ...remote,
    downloads,
    refuges: {
      ...remote.refuges,
      async getById(id) {
        const refuge = await read<Location | null>(id, () => remote.refuges.getById(id), (copy) => copy.refuge);
        if (refuge || !(await isOffline())) return refuge;
        // El mapa baixat porta la fitxa bàsica dels refugis de la zona: val més això que res
        const onMap = (await remote.offlineMap.listRefuges().catch(() => [])).find((item) => item.id === id);
        // El servei torna `null` tant si no existeix com si no hi ha xarxa: sense xarxa és un error, no un refugi que falta
        if (!onMap) throw new ApiError('Sense connexió', 'network', 0);
        return onMap;
      },
    },
    experiences: { ...remote.experiences, listByRefuge: (id) => read(id, () => remote.experiences.listByRefuge(id), (copy) => copy.experiences) },
    doubts: { ...remote.doubts, listByRefuge: (id) => read(id, () => remote.doubts.listByRefuge(id), (copy) => copy.doubts) },
    media: { ...remote.media, listByRefuge: (id) => read(id, () => remote.media.listByRefuge(id), (copy) => copy.media) },
  };
}
