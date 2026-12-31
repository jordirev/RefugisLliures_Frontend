import type { PickedAsset, PreparedMediaFile } from '../services/MediaUploadService';

export const mediaTypeOf = ({ type, mimeType }: PickedAsset): PreparedMediaFile['mediaType'] => (type === 'video' || mimeType?.startsWith('video/') ? 'video' : 'image');
