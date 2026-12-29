import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { AVATAR_MAX_LONG_EDGE, MAX_VIDEO_DURATION_SECONDS, getExtension, MediaUploadError, MediaUploadService, type PickedAsset, type PreparedMediaFile } from '../../services/MediaUploadService';
import { takenAtOf } from '../../utils/exifDate';
import type { MediaRepository } from '../types';

/** Fotos i vídeos que esperen connexió. La galeria comprimida és a la memòria cau, i Android la pot buidar. */
const waitingFolder = () => new Directory(Paths.document, 'per-enviar');
const nameOf = (uri: string) => uri.split('/').pop()!;
let copies = 0;
const release = (files: readonly PreparedMediaFile[]) => files.forEach(({ uri }) => {
  const copy = new File(waitingFolder(), nameOf(uri));
  if (copy.exists) copy.delete();
});

// El selector hi copia l'original, amb la ubicació a dins si en té, i ni ell ni el compressor no esborren res
const PICKER_FOLDER = 'ImagePicker';
const POSTER_FOLDER = 'thumbnails';
const quietly = (clean: () => void) => {
  if (Platform.OS === 'web') return;
  try { clean(); } catch (error) { console.warn('No s\'han pogut esborrar les còpies temporals', error); }
};
const erase = (entry: File | Directory) => quietly(() => { if (entry.exists) entry.delete(); });
const forgetOriginal = (uri: string) => {
  if (uri.includes(`/${PICKER_FOLDER}/`)) quietly(() => erase(new File(uri)));
};

export const devicePhotos: Pick<MediaRepository, 'pick' | 'prepare' | 'discard' | 'keep' | 'locate' | 'release' | 'sweep' | 'clearPicked'> = {
  async pick({ imagesOnly, limit }) {
    // El selector del sistema només dona a l'app el que es tria: no cal cap permís de galeria
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: imagesOnly ? ['images'] : ['images', 'videos'],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      allowsEditing: imagesOnly && limit === 1,
      aspect: [1, 1],
      videoMaxDuration: MAX_VIDEO_DURATION_SECONDS,
      quality: 1,
      exif: !imagesOnly,
      ...(Platform.OS === 'ios' ? { presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN } : null),
    });
    if (result.canceled || !result.assets?.length) return null;
    return result.assets.map(({ exif, ...asset }): PickedAsset => ({ ...asset, takenAt: takenAtOf(exif) }));
  },
  async prepare(asset, { avatar }) {
    const ready = await MediaUploadService.prepareAsset(asset, { imagesOnly: avatar, maxImageEdge: avatar ? AVATAR_MAX_LONG_EDGE : undefined });
    if (ready.uri !== asset.uri) forgetOriginal(asset.uri);
    return ready;
  },
  async discard(asset) {
    const preview = await MediaUploadService.previewOf(asset);
    forgetOriginal(asset.uri);
    return preview;
  },
  async keep(files) {
    if (Platform.OS === 'web') return [...files];
    const kept: PreparedMediaFile[] = [];
    try {
      const folder = waitingFolder();
      folder.create({ intermediates: true, idempotent: true });
      for (const file of files) {
        const copy = new File(folder, `${Date.now()}-${(copies += 1)}.${getExtension(file.uri) ?? 'bin'}`);
        kept.push({ ...file, uri: copy.uri });
        await new File(file.uri).copy(copy);
      }
      return kept;
    } catch (error) {
      release(kept);
      throw new MediaUploadError(`No s'han pogut desar els fitxers: ${error}`, 'no_space');
    }
  },
  locate: (file) => (Platform.OS === 'web' ? file : { ...file, uri: new File(waitingFolder(), nameOf(file.uri)).uri }),
  release: (files) => { if (Platform.OS !== 'web') release(files); },
  sweep(inUse) {
    if (Platform.OS === 'web' || !waitingFolder().exists) return;
    const wanted = new Set(inUse.map(({ uri }) => nameOf(uri)));
    waitingFolder().list().forEach((entry) => {
      if (!wanted.has(nameOf(entry.uri))) entry.delete();
    });
  },
  clearPicked() {
    quietly(() => {
      [PICKER_FOLDER, 'ImageManipulator', POSTER_FOLDER].forEach((name) => erase(new Directory(Paths.cache, name)));
      // El compressor deixa els vídeos solts a l'arrel de la memòria cau
      Paths.cache.list().forEach((entry) => {
        if (entry instanceof File && getExtension(entry.uri) === 'mp4') erase(entry);
      });
    });
  },
};
