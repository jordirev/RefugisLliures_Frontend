import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { ImageMetadata } from '../../models';
import type { RefugeCopy } from '../types';
import { inParallel } from '../../utils/inParallel';
import { withPhotos, type CopyStore } from '../downloads';

/** Una carpeta per refugi, amb les fotos i un `refuge.json` que s'escriu l'últim: sense ell, la còpia no existeix. */
const ROOT = 'refugis-baixats';
const INDEX = 'refuge.json';
const safe = (text: string) => text.replace(/[^\w.-]+/g, '_');
const root = () => new Directory(Paths.document, ROOT);
const folderOf = (id: string) => new Directory(Paths.document, ROOT, safe(id));
const photoIn = (folder: Directory, media: ImageMetadata) => new File(folder, safe(media.key));

/** Es baixa amb un altre nom i es reanomena en acabar: si es talla, no queda mitja foto que sembli sencera. */
async function fetchPhoto(folder: Directory, media: ImageMetadata) {
  const file = photoIn(folder, media);
  if (file.exists) return;
  const part = new File(folder, `${file.name}.part`);
  await File.downloadFileAsync(media.url, part, { idempotent: true });
  await part.move(file);
}

async function readFolder(folder: Directory): Promise<RefugeCopy | null> {
  const index = new File(folder, INDEX);
  if (!index.exists) return null;
  try {
    const copy: RefugeCopy = JSON.parse(await index.text());
    const names = new Set(folder.list().map((entry) => entry.name));
    // La carpeta de documents pot canviar de lloc en actualitzar l'app: l'adreça es calcula cada vegada
    return withPhotos(copy, (media) => (names.has(safe(media.key)) ? photoIn(folder, media).uri : null));
  } catch {
    return null;
  }
}

/** Refugis baixats, desats com a fitxers al telèfon. */
export const deviceCopies: CopyStore = {
  isAvailable: Platform.OS !== 'web',
  async readAll() {
    if (!root().exists) return [];
    const folders = root().list().filter((entry): entry is Directory => entry instanceof Directory);
    return (await Promise.all(folders.map(readFolder))).filter((copy): copy is RefugeCopy => copy !== null);
  },
  read: (id) => readFolder(folderOf(id)),
  async write(copy) {
    const folder = folderOf(copy.refuge.id);
    folder.create({ intermediates: true, idempotent: true });
    // Una foto que falla no fa perdre la resta: simplement no hi serà
    await inParallel(copy.media, (media) => fetchPhoto(folder, media).catch(() => undefined));
    await new File(folder, INDEX).write(JSON.stringify(copy));
    const wanted = new Set([INDEX, ...copy.media.map((media) => safe(media.key))]);
    folder.list().forEach((entry) => {
      if (!wanted.has(entry.name)) entry.delete();
    });
  },
  async remove(id) {
    const folder = folderOf(id);
    if (folder.exists) folder.delete();
  },
  sizeMb: async (ids) => ids.reduce((sum, id) => sum + (folderOf(id).size ?? 0), 0) / 1024 ** 2,
};
