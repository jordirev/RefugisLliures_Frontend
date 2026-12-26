/**
 * Servei per gestionar els mitjans (imatges i vídeos) dels refugis.
 *
 * La pujada ja no passa per aquí (multipart antic): es fa amb URL PUT prefirmada
 * des de `MediaUploadService` + hook `useMediaUpload`.
 */

import { ImageMetadata } from '../models';
import { apiGet, apiDelete } from './apiClient';
import { ImageMetadataDTO } from './dto/RefugiDTO';
import { mapImageMetadataFromDTO } from './mappers/RefugiMapper';
import { COMMON_FAILURES, failure } from './apiErrors';
import { pathId, pathSegment } from './apiPath';
import { API_BASE_URL } from '../config/api';

/**
 * Interfície per la resposta de la llista de mitjans
 */
interface RefugeMediaListResponse {
  media: ImageMetadataDTO[];
}

export class RefugeMediaService {
  /**
   * Obté la llista de tots els mitjans (imatges i vídeos) d'un refugi
   * GET /api/refuges/{id}/media/
   */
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

  /**
   * Elimina un mitjà d'un refugi. Cal ser-ne el creador o administrador
   * DELETE /api/refuges/{id}/media/{key}/
   *
   * @param mediaKey - Key del mitjà (path complet al fitxer)
   */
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
