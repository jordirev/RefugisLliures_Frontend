import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AVATAR_MAX_LONG_EDGE, MAX_VIDEO_DURATION_SECONDS, MediaUploadService, type PickedAsset } from '../../services/MediaUploadService';
import type { MediaRepository } from '../types';

export const devicePhotos: Pick<MediaRepository, 'pick' | 'prepare'> = {
  async pick({ imagesOnly, limit }) {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return 'denied';
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: imagesOnly ? ['images'] : ['images', 'videos'],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      // Foto de perfil: el retall quadrat el fa el sistema
      allowsEditing: imagesOnly && limit === 1,
      aspect: [1, 1],
      videoMaxDuration: MAX_VIDEO_DURATION_SECONDS,
      quality: 1, // la compressió la fem nosaltres
      ...(Platform.OS === 'ios' ? { presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN } : null),
    });
    return result.canceled || !result.assets?.length ? null : (result.assets as PickedAsset[]);
  },
  prepare: (asset, { avatar }) => MediaUploadService.prepareAsset(asset, { imagesOnly: avatar, maxImageEdge: avatar ? AVATAR_MAX_LONG_EDGE : undefined }),
};
