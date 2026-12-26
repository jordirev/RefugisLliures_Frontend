import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import { RenovationDTO } from './dto/RenovationDTO';
import { buildApiError, contentWriteError, detailLines, failure, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

/**
 * Interfície per crear una nova renovation
 */
export interface CreateRenovationRequest {
  refuge_id: string;
  ini_date: string; // Format: YYYY-MM-DD
  fin_date: string; // Format: YYYY-MM-DD
  description: string;
  materials_needed?: string;
  group_link: string;
}

/**
 * Interfície per actualitzar una renovation
 */
export interface UpdateRenovationRequest {
  ini_date?: string; // Format: YYYY-MM-DD
  fin_date?: string; // Format: YYYY-MM-DD
  description?: string;
  materials_needed?: string;
  group_link?: string;
}

/** 409: en aquelles dates el refugi ja té una altra reforma, que és la que porta. */
export class OverlapError extends Error {
  constructor(message: string, readonly overlappingRenovation?: RenovationDTO) {
    super(message);
    this.name = 'OverlapError';
  }
}

async function overlapError(response: Response): Promise<OverlapError> {
  const data = await readJsonSafe(response);
  return new OverlapError(data?.error, data?.overlapping_renovation);
}

const NOT_FOUND = { 404: 'Renovation no trobada' };

/**
 * Servei per gestionar les renovations de refugis. Tot requereix autenticació.
 */
export class RenovationService {
  /** Obté totes les renovations actives (no finalitzades) */
  static async getAllRenovations(): Promise<RenovationDTO[]> {
    try {
      const response = await apiGet(`${API_BASE_URL}/renovations/`);
      if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
      return await response.json();
    } catch (error) {
      console.error('Error loading renovations:', error);
      throw new Error('No s\'han pogut carregar les renovations');
    }
  }

  /** Obté una renovation específica per ID, o null si no s'ha pogut obtenir */
  static async getRenovationById(id: string): Promise<RenovationDTO | null> {
    try {
      const response = await apiGet(`${API_BASE_URL}/renovations/${pathId(id)}/`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching renovation ${id}:`, error);
      return null;
    }
  }

  /**
   * Crea una nova renovation
   * @throws OverlapError si se solapa amb una altra renovation; ApiError `user_blocked`, `age_not_confirmed` o `not_found`
   */
  static async createRenovation(renovation: CreateRenovationRequest): Promise<RenovationDTO> {
    const response = await apiPost(`${API_BASE_URL}/renovations/`, renovation);
    if (response.status === 403) throw await contentWriteError(response, 'No tens permís per crear la renovation');
    if (response.status === 404) throw await buildApiError(response, 'Refugi no trobat', { defaultCode: 'not_found' });
    if (response.status === 409) throw await overlapError(response);
    if (!response.ok) {
      const data = await readJsonSafe(response);
      if (data?.details) throw new Error([data.error, ...detailLines(data.details)].join('\n'));
      throw await failure(response, {}, data);
    }
    return response.json();
  }

  /**
   * Actualitza una renovation existent. Només ho pot fer el creador
   * @throws OverlapError si se solapa amb una altra renovation; ApiError `user_blocked`, `age_not_confirmed` o `not_owner`
   */
  static async updateRenovation(id: string, updates: UpdateRenovationRequest): Promise<RenovationDTO> {
    const response = await apiPatch(`${API_BASE_URL}/renovations/${pathId(id)}/`, updates);
    if (response.status === 403) {
      throw await contentWriteError(response, 'Només el creador pot actualitzar aquesta renovation', ['not_owner'], 'not_owner');
    }
    if (response.status === 409) throw await overlapError(response);
    if (!response.ok) throw await failure(response, { fixed: NOT_FOUND });
    return response.json();
  }

  /** Elimina una renovation. Només ho pot fer el creador */
  static async deleteRenovation(id: string): Promise<void> {
    const response = await apiDelete(`${API_BASE_URL}/renovations/${pathId(id)}/`);
    if (!response.ok) {
      throw await failure(response, { fixed: { 403: 'Només el creador pot eliminar aquesta renovation', ...NOT_FOUND } });
    }
  }

  /**
   * Afegeix l'usuari autenticat com a participant d'una renovation. El creador no s'hi pot unir
   * @throws ApiError amb codi `user_blocked`, `age_not_confirmed` o `expelled` (403); Error si és el creador o ja és participant
   */
  static async joinRenovation(id: string): Promise<RenovationDTO> {
    const response = await apiPost(`${API_BASE_URL}/renovations/${pathId(id)}/participants/`, {});
    if (response.status === 403) {
      // Sense cap altre codi, expulsat pel creador (el backend no retorna cap llista)
      throw await contentWriteError(response, "Has estat expulsat d'aquesta renovation", ['expelled'], 'expelled');
    }
    if (!response.ok) {
      throw await failure(response, { fixed: NOT_FOUND, fallback: { 400: 'No et pots unir a aquesta renovation' } });
    }
    return response.json();
  }

  /**
   * Elimina un participant d'una renovation: un mateix, o qualsevol si qui ho demana n'és el creador
   */
  static async removeParticipant(renovationId: string, participantUid: string): Promise<RenovationDTO> {
    const response = await apiDelete(`${API_BASE_URL}/renovations/${pathId(renovationId)}/participants/${pathId(participantUid)}/`);
    if (!response.ok) {
      throw await failure(response, { fixed: { 403: 'No tens permís per eliminar aquest participant', ...NOT_FOUND } });
    }
    return response.json();
  }
}
