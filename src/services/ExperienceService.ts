import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import { contentWriteError, failure } from './apiErrors';
import { 
  ExperienceDTO, 
  ExperienceListResponseDTO,
  ExperienceCreateResponseDTO,
  ExperienceUpdateResponseDTO
} from './dto/ExperienceDTO';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

/**
 * Interfície per crear una nova experiència
 */
export interface CreateExperienceRequest {
  /** Dia de la visita (AAAA-MM-DD), que no pot ser futur */
  visited_on?: string;
  refuge_id: string;
  comment: string;
  /** Valoració de l'estat del refugi (0-3). Obligatori en crear (sense valor, el backend respon 400) */
  condition: number;
}

/**
 * Interfície per actualitzar una experiència
 */
export interface UpdateExperienceRequest {
  /** Dia de la visita (AAAA-MM-DD). Si no s'envia, no es toca */
  visited_on?: string;
  comment?: string;
  /** Valoració de l'estat del refugi (0-3). Al backend és opcional en editar, però l'app l'envia sempre */
  condition: number;
}

/**
 * Comprova que la valoració de l'estat és un enter entre 0 i 3
 */
function assertValidCondition(condition: unknown): asserts condition is number {
  if (typeof condition !== 'number' || !Number.isInteger(condition) || condition < 0 || condition > 3) {
    throw new Error("L'estat del refugi (condition) ha de ser un enter entre 0 i 3");
  }
}

/**
 * Servei per gestionar les experiències de refugis. Tot requereix autenticació.
 */
export class ExperienceService {
  /**
   * Obté totes les experiències d'un refugi ordenades per data de modificació descendent
   * GET /api/experiences/?refuge_id={refuge_id}
   */
  static async getExperiencesByRefuge(refugeId: string): Promise<ExperienceDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/experiences/?refuge_id=${pathId(refugeId)}`);
    if (!response.ok) throw await failure(response, { fallback: { 400: 'El refuge_id és requerit', 404: 'Refugi no trobat' } });
    const data: ExperienceListResponseDTO = await response.json();
    return data.experiences;
  }

  /**
   * Crea una nova experiència (només text) per a un refugi.
   * POST /api/experiences/  JSON {refuge_id, comment, condition, visited_on?}  (condition 0-3 obligatori)
   * Els fitxers es pugen després amb upload-intents (target=experience).
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403)
   */
  static async createExperience(request: CreateExperienceRequest): Promise<ExperienceCreateResponseDTO> {
    assertValidCondition(request.condition);
    const response = await apiPost(`${API_BASE_URL}/experiences/`, {
      refuge_id: request.refuge_id,
      comment: request.comment,
      condition: request.condition,
      ...(request.visited_on ? { visited_on: request.visited_on } : null),
    });
    if (response.status === 403) throw await contentWriteError(response, "No tens permís per crear l'experiència");
    if (!response.ok) {
      throw await failure(response, { fallback: { 400: 'Dades invàlides', 401: 'No autenticat', 404: 'Refugi no trobat' } });
    }
    return response.json();
  }

  /**
   * Actualitza el comentari d'una experiència existent.
   * PATCH /api/experiences/{experience_id}/  JSON {comment, condition, visited_on?}
   * Els fitxers nous es pugen amb upload-intents (target=experience).
   * Cal ser el creador de l'experiència (el backend ho comprova: 403)
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403)
   */
  static async updateExperience(experienceId: string, request: UpdateExperienceRequest): Promise<ExperienceUpdateResponseDTO> {
    assertValidCondition(request.condition);
    const response = await apiPatch(`${API_BASE_URL}/experiences/${pathId(experienceId)}/`, {
      condition: request.condition,
      ...(request.comment ? { comment: request.comment } : null),
      ...(request.visited_on ? { visited_on: request.visited_on } : null),
    });
    if (response.status === 403) {
      const message = 'No tens permisos per editar aquesta experiència';
      const error = await contentWriteError(response, message);
      // Sense cap codi conegut és que no n'és el creador
      if (error.code === 'forbidden') error.message = message;
      throw error;
    }
    if (!response.ok) {
      throw await failure(response, { fallback: { 400: 'Dades invàlides', 401: 'No autenticat', 404: 'Experiència no trobada' } });
    }
    return response.json();
  }

  /**
   * Elimina una experiència i tots els seus mitjans associats
   * DELETE /api/experiences/{experience_id}/
   * Cal ser el creador de l'experiència
   */
  static async deleteExperience(experienceId: string): Promise<void> {
    const response = await apiDelete(`${API_BASE_URL}/experiences/${pathId(experienceId)}/`);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { 401: 'No autenticat', 403: 'No tens permisos per eliminar aquesta experiència' },
        fallback: { 404: 'Experiència no trobada' },
      });
    }
  }
}
