import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AVATAR_MAX_LONG_EDGE, MAX_VIDEO_DURATION_SECONDS, MediaUploadService, type PickedAsset } from '../../services/MediaUploadService';
import { takenAtOf } from '../../utils/exifDate';
import type { MediaRepository } from '../types';

export const devicePhotos: Pick<MediaRepository, 'pick' | 'prepare'> = {
  async pick({ imagesOnly, limit }) {
    // El selector del sistema només dona a l'app el que es tria: no cal cap permís de galeria
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: imagesOnly ? ['images'] : ['images', 'videos'],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      // Foto de perfil: el retall quadrat el fa el sistema
      allowsEditing: imagesOnly && limit === 1,
      aspect: [1, 1],
      videoMaxDuration: MAX_VIDEO_DURATION_SECONDS,
      quality: 1, // la compressió la fem nosaltres
      exif: !imagesOnly,
      ...(Platform.OS === 'ios' ? { presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN } : null),
    });
    if (result.canceled || !result.assets?.length) return null;
    // De l'EXIF només en surt la data: la ubicació i el dispositiu es queden aquí
    return result.assets.map(({ exif, ...asset }): PickedAsset => ({ ...asset, takenAt: takenAtOf(exif) }));
  },
  prepare: (asset, { avatar }) => MediaUploadService.prepareAsset(asset, { imagesOnly: avatar, maxImageEdge: avatar ? AVATAR_MAX_LONG_EDGE : undefined }),
};
