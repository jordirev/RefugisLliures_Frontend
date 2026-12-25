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
  UpdateRefugeVisitResponseDTO,
  DeleteRefugeVisitResponseDTO,
  RefugeVisitErrorResponseDTO
} from './dto/RefugeVisitDTO';
import { MAX_NUM_VISITORS } from '../utils/visitLimits';
import { buildApiError, CONTENT_WRITE_ERROR_CODES } from './apiErrors';
import { mapRefugeVisitFromDTO, mapRefugeVisitsFromDTO } from './mappers/RefugeVisitMapper';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

export { MAX_NUM_VISITORS };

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

/**
 * Servei per gestionar les visites a refugis
 */
export class RefugeVisitService {
  /**
   * Obté totes les visites actuals i futures d'un refugi
   * Requereix autenticació
   * 
   * @param refugeId - ID del refugi
   * @returns Array de visites del refugi ordenades per data ascendent
   * @throws Error si el refugi no es troba o hi ha un error del servidor
   */
  static async getRefugeVisits(refugeId: string): Promise<RefugeVisit[]> {
    try {
      const url = `${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/`;
      const response = await apiGet(url);
      
      if (response.status === 404) {
        throw new Error('Refugi no trobat');
      }
      
      if (response.status === 401) {
        throw new Error('No autenticat');
      }
      
      if (!response.ok) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
      }
      
      const data: RefugeVisitsResponseDTO = await response.json();
      return mapRefugeVisitsFromDTO(data.result);
    } catch (error) {
      console.error(`Error loading visits for refuge ${refugeId}:`, error);
      throw error;
    }
  }

  /**
   * Obté totes les visites d'un usuari
   * Requereix autenticació i que l'usuari autenticat sigui el mateix que el uid
   * 
   * @param uid - UID de l'usuari
   * @returns Array de visites de l'usuari amb refuge_id ordenades per data descendent
   * @throws Error si no hi ha permís o hi ha un error del servidor
   */
  static async getUserVisits(uid: string): Promise<UserRefugeVisit[]> {
    try {
      const url = `${API_BASE_URL}/users/${pathId(uid)}/visits/`;
      const response = await apiGet(url);
      
      if (response.status === 401) {
        throw new Error('No autenticat');
      }
      
      if (response.status === 403) {
        throw new Error('No tens permís per accedir a aquestes dades');
      }
      
      if (!response.ok) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
      }
      
      const data: UserVisitsResponseDTO = await response.json();
      
      // Mapejar les visites d'usuari (que inclouen refuge_id)
      return data.result.map(dto => ({
        ...mapRefugeVisitFromDTO(dto),
        refuge_id: dto.refuge_id || '' // Assegurar que refuge_id està present
      }));
    } catch (error) {
      console.error(`Error loading visits for user ${uid}:`, error);
      throw error;
    }
  }

  /**
   * Crea una nova visita o afegeix un visitant a una visita existent
   * Requereix autenticació
   * 
   * @param refugeId - ID del refugi
   * @param visitDate - Data de la visita (format: YYYY-MM-DD)
   * @param request - Dades de la visita (num_visitors)
   * @returns Visita creada o actualitzada
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403); Error si el refugi no es troba, l'usuari ja està registrat o hi ha errors de validació (num_visitors > 100, data no YYYY-MM-DD)
   */
  static async createRefugeVisit(
    refugeId: string,
    visitDate: string,
    request: CreateRefugeVisitRequest
  ): Promise<RefugeVisit> {
    try {
      assertVisitDate(visitDate);
      const url = `${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/${visitDate}/`;
      const body: CreateRefugeVisitRequestDTO = {
        num_visitors: request.num_visitors
      };
      
      const response = await apiPost(url, body);
      
      if (response.status === 403) {
        // user_blocked / age_not_confirmed
        throw await buildApiError(response, 'No tens permís per fer aquesta acció', {
          knownCodes: CONTENT_WRITE_ERROR_CODES,
          defaultCode: 'forbidden',
        });
      }

      if (response.status === 404) {
        throw new Error('Refugi no trobat');
      }
      
      if (response.status === 401) {
        throw new Error('No autenticat');
      }
      
      if (response.status === 400) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Paràmetres invàlids o usuari ja registrat');
      }
      
      if (!response.ok) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
      }
      
      const data: CreateRefugeVisitResponseDTO = await response.json();
      return mapRefugeVisitFromDTO(data.visit);
    } catch (error) {
      console.error(`Error creating visit for refuge ${refugeId} on ${visitDate}:`, error);
      throw error;
    }
  }

  /**
   * Actualitza el nombre de visitants d'un usuari en una visita
   * Requereix autenticació
   * 
   * @param refugeId - ID del refugi
   * @param visitDate - Data de la visita (format: YYYY-MM-DD)
   * @param request - Dades per actualitzar (num_visitors)
   * @returns Visita actualitzada
   * @throws ApiError amb codi `user_blocked` o `age_not_confirmed` (403); Error si el refugi no es troba, l'usuari no està registrat o hi ha errors de validació
   */
  static async updateRefugeVisit(
    refugeId: string,
    visitDate: string,
    request: UpdateRefugeVisitRequest
  ): Promise<RefugeVisit> {
    try {
      assertVisitDate(visitDate);
      const url = `${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/${visitDate}/`;
      const body: UpdateRefugeVisitRequestDTO = {
        num_visitors: request.num_visitors
      };
      
      const response = await apiPatch(url, body);
      
      if (response.status === 403) {
        // user_blocked / age_not_confirmed
        throw await buildApiError(response, 'No tens permís per fer aquesta acció', {
          knownCodes: CONTENT_WRITE_ERROR_CODES,
          defaultCode: 'forbidden',
        });
      }

      if (response.status === 404) {
        throw new Error('Refugi o visita no trobats');
      }
      
      if (response.status === 401) {
        throw new Error('No autenticat');
      }
      
      if (response.status === 400) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Paràmetres invàlids o usuari no registrat');
      }
      
      if (!response.ok) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
      }
      
      const data: UpdateRefugeVisitResponseDTO = await response.json();
      return mapRefugeVisitFromDTO(data.visit);
    } catch (error) {
      console.error(`Error updating visit for refuge ${refugeId} on ${visitDate}:`, error);
      throw error;
    }
  }

  /**
   * Elimina un visitant d'una visita
   * Requereix autenticació
   * 
   * @param refugeId - ID del refugi
   * @param visitDate - Data de la visita (format: YYYY-MM-DD)
   * @returns true si l'eliminació ha estat exitosa
   * @throws Error si el refugi no es troba, l'usuari no està registrat o hi ha errors
   */
  static async deleteRefugeVisit(
    refugeId: string,
    visitDate: string
  ): Promise<boolean> {
    try {
      assertVisitDate(visitDate);
      const url = `${API_BASE_URL}/refuges/${pathId(refugeId)}/visits/${visitDate}/`;
      const response = await apiDelete(url);
      
      if (response.status === 404) {
        throw new Error('Refugi o visita no trobats');
      }
      
      if (response.status === 401) {
        throw new Error('No autenticat');
      }
      
      if (response.status === 400) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Usuari no registrat a la visita');
      }
      
      if (!response.ok) {
        const errorData: RefugeVisitErrorResponseDTO = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
      }
      
      // La resposta és 200 OK amb un missatge
      const data: DeleteRefugeVisitResponseDTO = await response.json();
      console.log(data.message);
      return true;
    } catch (error) {
      console.error(`Error deleting visit for refuge ${refugeId} on ${visitDate}:`, error);
      throw error;
    }
  }
}
