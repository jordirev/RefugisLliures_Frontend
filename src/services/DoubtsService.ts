import { apiGet, apiPost, apiDelete } from './apiClient';
import { DoubtDTO, AnswerDTO } from './dto/DoubtDTO';
import { buildApiError, contentWriteError, failure } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

export interface CreateDoubtRequest {
  refuge_id: string;
  message: string;
}

export interface CreateAnswerRequest {
  message: string;
}

const notOwner = (response: Response, message: string) =>
  buildApiError(response, message, { knownCodes: ['not_owner'], defaultCode: 'not_owner' });

export class DoubtsService {
  static async getDoubtsByRefuge(refugeId: string): Promise<DoubtDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/doubts/?refuge_id=${pathId(refugeId)}`);
    if (!response.ok) throw await failure(response, { fallback: { 404: 'Refugi no trobat' } });
    return response.json();
  }

  static async createDoubt(request: CreateDoubtRequest): Promise<DoubtDTO> {
    const response = await apiPost(`${API_BASE_URL}/doubts/`, request);
    if (response.status === 403) throw await contentWriteError(response, 'No tens permís per crear el dubte');
    if (!response.ok) throw await failure(response, { fallback: { 400: 'Dades invàlides', 404: 'Refugi no trobat' } });
    return response.json();
  }

  static async deleteDoubt(doubtId: string): Promise<void> {
    const response = await apiDelete(`${API_BASE_URL}/doubts/${pathId(doubtId)}/`);
    if (response.status === 403) throw await notOwner(response, 'No tens permisos per eliminar aquest dubte');
    if (!response.ok) throw await failure(response, { fallback: { 404: 'Dubte no trobat' } });
  }

  static async createAnswer(doubtId: string, request: CreateAnswerRequest): Promise<AnswerDTO> {
    const response = await apiPost(`${API_BASE_URL}/doubts/${pathId(doubtId)}/answers/`, request);
    if (response.status === 403) throw await contentWriteError(response, 'No tens permís per respondre');
    if (!response.ok) throw await failure(response, { fallback: { 400: 'Dades invàlides', 404: 'Dubte no trobat' } });
    return response.json();
  }

  static async deleteAnswer(doubtId: string, answerId: string): Promise<void> {
    const response = await apiDelete(`${API_BASE_URL}/doubts/${pathId(doubtId)}/answers/${pathId(answerId)}/`);
    if (response.status === 403) throw await notOwner(response, 'No tens permisos per eliminar aquesta resposta');
    if (!response.ok) throw await failure(response, { fallback: { 404: 'Resposta no trobada' } });
  }
}
