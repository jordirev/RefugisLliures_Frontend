import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import { RenovationDTO } from './dto/RenovationDTO';
import { ApiError, buildApiError, contentWriteError, detailLines, failure, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

export interface CreateRenovationRequest {
  refuge_id: string;
  ini_date: string;
  fin_date: string;
  description: string;
  materials_needed?: string;
  group_link: string;
}

export interface UpdateRenovationRequest {
  ini_date?: string;
  fin_date?: string;
  description?: string;
  materials_needed?: string;
  group_link?: string;
}

export class OverlapError extends Error {
  constructor(message: string, readonly overlappingRenovation?: RenovationDTO) {
    super(message);
    this.name = 'OverlapError';
  }
}

async function datesError(response: Response): Promise<Error> {
  const data = await readJsonSafe(response);
  if (data?.code === 'renovation_finished') return new ApiError(data.message, data.code, response.status, data);
  return new OverlapError(data?.error, data?.overlapping_renovation);
}

const NOT_FOUND = { 404: 'Renovation no trobada' };

export class RenovationService {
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

  static async getFinishedRenovations(): Promise<RenovationDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/renovations/finished/`);
    if (response.status === 404) return [];
    if (!response.ok) throw await failure(response, {});
    return response.json();
  }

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

  static async createRenovation(renovation: CreateRenovationRequest): Promise<RenovationDTO> {
    const response = await apiPost(`${API_BASE_URL}/renovations/`, renovation);
    if (response.status === 403) throw await contentWriteError(response, 'No tens permís per crear la renovation');
    if (response.status === 404) throw await buildApiError(response, 'Refugi no trobat', { defaultCode: 'not_found' });
    if (response.status === 409) throw await datesError(response);
    if (!response.ok) {
      const data = await readJsonSafe(response);
      if (data?.details) throw new Error([data.error, ...detailLines(data.details)].join('\n'));
      throw await failure(response, {}, data);
    }
    return response.json();
  }

  static async updateRenovation(id: string, updates: UpdateRenovationRequest): Promise<RenovationDTO> {
    const response = await apiPatch(`${API_BASE_URL}/renovations/${pathId(id)}/`, updates);
    if (response.status === 403) {
      throw await contentWriteError(response, 'Només el creador pot actualitzar aquesta renovation', ['not_owner'], 'not_owner');
    }
    if (response.status === 409) throw await datesError(response);
    if (!response.ok) throw await failure(response, { fixed: NOT_FOUND });
    return response.json();
  }

  static async finishRenovation(id: string): Promise<RenovationDTO> {
    const response = await apiPost(`${API_BASE_URL}/renovations/${pathId(id)}/finish/`, {});
    if (response.status === 403) {
      throw await contentWriteError(response, 'Només el creador pot donar per acabada aquesta renovation', ['not_owner'], 'not_owner');
    }
    if (response.status === 409) throw await buildApiError(response, 'Aquesta renovation encara no ha començat');
    if (!response.ok) throw await failure(response, { fixed: NOT_FOUND });
    return response.json();
  }

  static async deleteRenovation(id: string): Promise<void> {
    const response = await apiDelete(`${API_BASE_URL}/renovations/${pathId(id)}/`);
    if (!response.ok) {
      throw await failure(response, { fixed: { 403: 'Només el creador pot eliminar aquesta renovation', ...NOT_FOUND } });
    }
  }

  static async joinRenovation(id: string): Promise<RenovationDTO> {
    const response = await apiPost(`${API_BASE_URL}/renovations/${pathId(id)}/participants/`, {});
    if (response.status === 403) {
      throw await contentWriteError(response, "Has estat expulsat d'aquesta renovation", ['expelled'], 'expelled');
    }
    if (!response.ok) {
      throw await failure(response, { fixed: NOT_FOUND, fallback: { 400: 'No et pots unir a aquesta renovation' } });
    }
    return response.json();
  }

  static async removeParticipant(renovationId: string, participantUid: string): Promise<RenovationDTO> {
    const response = await apiDelete(`${API_BASE_URL}/renovations/${pathId(renovationId)}/participants/${pathId(participantUid)}/`);
    if (!response.ok) {
      throw await failure(response, { fixed: { 403: 'No tens permís per eliminar aquest participant', ...NOT_FOUND } });
    }
    return response.json();
  }
}
