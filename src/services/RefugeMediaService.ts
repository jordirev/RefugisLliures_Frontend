import { ImageMetadata } from '../models';
import { apiGet, apiDelete } from './apiClient';
import { ImageMetadataDTO } from './dto/RefugiDTO';
import { mapImageMetadataFromDTO } from './mappers/RefugiMapper';
import { COMMON_FAILURES, failure } from './apiErrors';
import { pathId, pathSegment } from './apiPath';
import { API_BASE_URL } from '../config/api';

interface RefugeMediaListResponse {
  media: ImageMetadataDTO[];
}

export class RefugeMediaService {
  static async getRefugeMedia(refugeId: string): Promise<ImageMetadata[]> {
    const response = await apiGet(`${API_BASE_URL}/refuges/${pathId(refugeId)}/media/`);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 404: 'El refugi especificat no existeix' },
        other: "No s'han pogut carregar els mitjans del refugi",
      });
    }
    const data: RefugeMediaListResponse = await response.json();
    if (!data || !Array.isArray(data.media)) {
      console.warn('Invalid media list response:', data);
      return [];
    }
    return data.media.map(mapImageMetadataFromDTO);
  }

  static async deleteRefugeMedia(refugeId: string, mediaKey: string): Promise<boolean> {
    if (!mediaKey) throw new Error("No s'ha proporcionat la key del mitjà a eliminar");
    const response = await apiDelete(`${API_BASE_URL}/refuges/${pathId(refugeId)}/media/${pathSegment(mediaKey)}/`);
    if (!response.ok) {
      throw await failure(response, {
        fixed: {
          ...COMMON_FAILURES,
          403: 'No tens permisos per eliminar aquest mitjà. Només el creador o un administrador poden fer-ho.',
          404: 'El mitjà especificat no existeix',
        },
        other: "No s'ha pogut eliminar el mitjà",
      });
    }
    return true;
  }
}
