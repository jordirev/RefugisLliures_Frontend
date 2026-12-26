/**
 * Servei per gestionar les visites a refugis
 */

import { RefugeVisit } from '../models';
import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import {
  RefugeVisitsResponseDTO,
  UserVisitsResponseDTO,
  CreateRefugeVisitRequestDTO,
  CreateRefugeVisitResponseDTO,
  UpdateRefugeVisitRequestDTO,
  UpdateRefugeVisitResponseDTO
} from './dto/RefugeVisitDTO';
import { contentWriteError, failure } from './apiErrors';
import { mapRefugeVisitFromDTO, mapRefugeVisitsFromDTO } from './mappers/RefugeVisitMapper';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

/** El backend exigeix la data de la URL estrictament en format YYYY-MM-DD */
const VISIT_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function assertVisitDate(visitDate: string): void {
  if (!VISIT_DATE_REGEX.test(visitDate)) {
    throw new Error('La data de la visita ha de tenir el format YYYY-MM-DD');
  }
}

/**
 * Interfície per crear una nova visita
 */
export interface CreateRefugeVisitRequest {
  num_visitors: number;
}

/**
 * Interfície per actualitzar una visita
 */
export interface UpdateRefugeVisitRequest {
  num_visitors: number;
}

/**
 * Interfície extesa de RefugeVisit que inclou refuge_id
 * Utilitzada per les visites d'usuari
 */
export interface UserRefugeVisit extends RefugeVisit {
  refuge_id: string;
}

const visitUrl = (refugeId: string, visitDate: string) => {
  assertVisitDate(visitDate);
  return `${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/${visitDate}/`;
};

const NOT_AUTHENTICATED = { 401: 'No autenticat' };
const REFUGE_NOT_FOUND = { ...NOT_AUTHENTICATED, 404: 'Refugi no trobat' };
const VISIT_NOT_FOUND = { ...NOT_AUTHENTICATED, 404: 'Refugi o visita no trobats' };
const NOT_ALLOWED = 'No tens permís per fer aquesta acció';

/**
 * Servei per gestionar les visites a refugis. Tot requereix autenticació, i les dates van en format YYYY-MM-DD.
 */
export class RefugeVisitService {
  /** Visites actuals i futures d'un refugi, per data ascendent */
  static async getRefugeVisits(refugeId: string): Promise<RefugeVisit[]> {
    const response = await apiGet(`${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/`);
    if (!response.ok) throw await failure(response, { fixed: REFUGE_NOT_FOUND });
    const data: RefugeVisitsResponseDTO = await response.json();
    return mapRefugeVisitsFromDTO(data.result);
  }

  /** Visites d'un usuari, per data descendent. Només les pot demanar ell mateix */
  static async getUserVisits(uid: string): Promise<UserRefugeVisit[]> {
    const response = await apiGet(`${API_BASE_URL}/users/${pathId(uid)}/visits/`);
    if (!response.ok) {
      throw await failure(response, { fixed: { ...NOT_AUTHENTICATED, 403: 'No tens permís per accedir a aquestes dades' } });
    }
    const data: UserVisitsResponseDTO = await response.json();
    return data.result.map((dto) => ({ ...mapRefugeVisitFromDTO(dto), refuge_id: dto.refuge_id || '' }));
  }

  /**
   * Apunta l'usuari a una visita, i la crea si no hi havia ningú aquell dia
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403); Error si ja hi està apuntat o les dades no valen
   */
  static async createRefugeVisit(refugeId: string, visitDate: string, { num_visitors }: CreateRefugeVisitRequest): Promise<RefugeVisit> {
    const body: CreateRefugeVisitRequestDTO = { num_visitors };
    const response = await apiPost(visitUrl(refugeId, visitDate), body);
    if (response.status === 403) throw await contentWriteError(response, NOT_ALLOWED);
    if (!response.ok) {
      throw await failure(response, { fixed: REFUGE_NOT_FOUND, fallback: { 400: 'Paràmetres invàlids o usuari ja registrat' } });
    }
    const data: CreateRefugeVisitResponseDTO = await response.json();
    return mapRefugeVisitFromDTO(data.visit);
  }

  /**
   * Canvia amb quantes persones hi va l'usuari
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403); Error si no hi està apuntat o les dades no valen
   */
  static async updateRefugeVisit(refugeId: string, visitDate: string, { num_visitors }: UpdateRefugeVisitRequest): Promise<RefugeVisit> {
    const body: UpdateRefugeVisitRequestDTO = { num_visitors };
    const response = await apiPatch(visitUrl(refugeId, visitDate), body);
    if (response.status === 403) throw await contentWriteError(response, NOT_ALLOWED);
    if (!response.ok) {
      throw await failure(response, { fixed: VISIT_NOT_FOUND, fallback: { 400: 'Paràmetres invàlids o usuari no registrat' } });
    }
    const data: UpdateRefugeVisitResponseDTO = await response.json();
    return mapRefugeVisitFromDTO(data.visit);
  }

  /** Desapunta l'usuari d'una visita */
  static async deleteRefugeVisit(refugeId: string, visitDate: string): Promise<boolean> {
    const response = await apiDelete(visitUrl(refugeId, visitDate));
    if (!response.ok) {
      throw await failure(response, { fixed: VISIT_NOT_FOUND, fallback: { 400: 'Usuari no registrat a la visita' } });
    }
    return true;
  }
}
