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

export interface CreateExperienceRequest {
  visited_on?: string;
  refuge_id: string;
  comment: string;
  condition: number;
}

export interface UpdateExperienceRequest {
  visited_on?: string;
  comment?: string;
  condition: number;
}

function assertValidCondition(condition: unknown): asserts condition is number {
  if (typeof condition !== 'number' || !Number.isInteger(condition) || condition < 0 || condition > 3) {
    throw new Error("L'estat del refugi (condition) ha de ser un enter entre 0 i 3");
  }
}

export class ExperienceService {
  static async getExperiencesByRefuge(refugeId: string): Promise<ExperienceDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/experiences/?refuge_id=${pathId(refugeId)}`);
    if (!response.ok) throw await failure(response, { fallback: { 400: 'El refuge_id és requerit', 404: 'Refugi no trobat' } });
    const data: ExperienceListResponseDTO = await response.json();
    return data.experiences;
  }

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
      if (error.code === 'forbidden') error.message = message;
      throw error;
    }
    if (!response.ok) {
      throw await failure(response, { fallback: { 400: 'Dades invàlides', 401: 'No autenticat', 404: 'Experiència no trobada' } });
    }
    return response.json();
  }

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
