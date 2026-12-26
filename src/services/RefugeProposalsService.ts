/**
 * Servei per gestionar les propostes de refugis
 */

import { RefugeProposal, Location, RefugeProposalStatus } from '../models';
import { 
  RefugeProposalDTO, 
  RefugeProposalCreateDTO, 
  RefugeProposalRejectDTO 
} from './dto/RefugeProposalDTO';
import { mapRefugeProposalFromDTO, mapRefugeProposalsFromDTO } from './mappers/RefugeProposalMapper';
import { mapPartialRefugiToDTO } from './mappers/RefugiMapper';
import { apiGet, apiPost } from './apiClient';
import { ApiError, COMMON_FAILURES, contentWriteError, detailLines, extractApiErrorCode, failure, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';
import { ALREADY_REVIEWED_CODE, LINK_ALREADY_USED_CODE, POSSIBLE_DUPLICATES_CODE, REFUGE_NOT_FOUND_CODE, type PossibleDuplicate } from './proposalCodes';

export * from './proposalCodes';

/** Error 409 `possible_duplicates`: porta la llista de refugis semblants (per distància) */
export class PossibleDuplicatesError extends ApiError {
  duplicates: PossibleDuplicate[];

  constructor(message: string, duplicates: PossibleDuplicate[], details?: unknown) {
    super(message, POSSIBLE_DUPLICATES_CODE, 409, details);
    this.name = 'PossibleDuplicatesError';
    this.duplicates = duplicates;
  }
}

function parsePossibleDuplicates(raw: unknown): PossibleDuplicate[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d) => d && typeof d === 'object' && d.id != null && typeof d.name === 'string')
    .map((d) => ({ id: String(d.id), name: d.name, distance_m: Number(d.distance_m) || 0 }));
}

const REVIEW_NOT_FOUND = "No s'ha trobat la proposta especificada";
const ALREADY_REVIEWED = 'Aquesta proposta ja ha estat revisada anteriorment';

async function fetchProposals(path: string, filters: Record<string, string | undefined>, forbidden: Record<number, string>, other: string): Promise<RefugeProposal[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value) params.append(key, value); });
  const query = params.toString();
  const response = await apiGet(`${API_BASE_URL}/${path}/${query ? `?${query}` : ''}`);
  if (!response.ok) {
    throw await failure(response, {
      fixed: { ...COMMON_FAILURES, ...forbidden },
      fallback: { 400: 'Paràmetres de filtre invàlids' },
      other,
    });
  }
  const proposals: RefugeProposalDTO[] = await response.json();
  if (!Array.isArray(proposals)) {
    console.error('Expected array but got:', proposals);
    return [];
  }
  return mapRefugeProposalsFromDTO(proposals);
}

export class RefugeProposalsService {
  /**
   * Crea una nova proposta de refugi
   * @throws PossibleDuplicatesError (409), ApiError `user_blocked` o `age_not_confirmed` (403), o Error amb el motiu
   */
  static async createProposal(data: RefugeProposalCreateDTO): Promise<RefugeProposal> {
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/`, data);
    if (response.status === 403) throw await contentWriteError(response, 'Forbidden');
    if (!response.ok) {
      const body = await readJsonSafe(response);
      if (response.status === 409 && extractApiErrorCode(body, [POSSIBLE_DUPLICATES_CODE])) {
        throw new PossibleDuplicatesError(body.message || body.error, parsePossibleDuplicates(body.possible_duplicates), body);
      }
      if (response.status === 400 && body?.details) throw new Error(`Dades invàlides: ${detailLines(body.details).join('; ')}`);
      throw await failure(response, {
        fixed: COMMON_FAILURES,
        fallback: { 400: 'Dades invàlides per crear la proposta' },
        other: "No s'ha pogut crear la proposta",
      }, body);
    }
    return mapRefugeProposalFromDTO(await response.json());
  }

  /** Totes les propostes de refugis (només admins) */
  static async listProposals(status?: RefugeProposalStatus): Promise<RefugeProposal[]> {
    return fetchProposals('refuges-proposals', { status }, {
      403: 'No tens permisos per veure les propostes. Només els administradors poden accedir a aquesta funcionalitat.',
    }, "No s'han pogut carregar les propostes");
  }

  /** Les propostes de l'usuari autenticat */
  static async listMyProposals(): Promise<RefugeProposal[]> {
    return fetchProposals('my-refuges-proposals', {}, {}, "No s'han pogut carregar les teves propostes");
  }

  /**
   * Aprova una proposta de refugi (només admins)
   * @throws ApiError 409 amb codi `link_already_used`, `refuge_not_found` o `already_reviewed`
   */
  static async approveProposal(proposalId: string): Promise<boolean> {
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/approve/`, {});
    if (response.status === 409) {
      const body = await readJsonSafe(response);
      const code = extractApiErrorCode(body, [LINK_ALREADY_USED_CODE, REFUGE_NOT_FOUND_CODE]);
      // Sense codi, és que ja està revisada
      throw code ? new ApiError(body.message || body.error, code, 409, body) : new ApiError(ALREADY_REVIEWED, ALREADY_REVIEWED_CODE, 409, body);
    }
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 403: 'No tens permisos per aprovar propostes. Només els administradors poden fer aquesta acció.', 404: REVIEW_NOT_FOUND },
        fallback: { 400: 'Paràmetres invàlids' },
        other: "No s'ha pogut aprovar la proposta",
      });
    }
    return true;
  }

  /** Rebutja una proposta de refugi (només admins) */
  static async rejectProposal(proposalId: string, reason?: string): Promise<boolean> {
    const body: RefugeProposalRejectDTO = reason ? { reason } : {};
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/reject/`, body);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 403: 'No tens permisos per rebutjar propostes. Només els administradors poden fer aquesta acció.', 404: REVIEW_NOT_FOUND, 409: ALREADY_REVIEWED },
        fallback: { 400: 'Paràmetres invàlids' },
        other: "No s'ha pogut rebutjar la proposta",
      });
    }
    return true;
  }

  /**
   * Crea una proposta per crear un nou refugi
   * 
   * @param payload - Dades del refugi a crear (format Location del frontend)
   * @param comment - Comentari opcional de la proposta
   * @returns La proposta creada
   * @throws Error amb missatge descriptiu en cas d'error
   */
  static async proposalCreateRefuge(
    payload: Location,
    comment?: string
  ): Promise<RefugeProposal> {
    const data: RefugeProposalCreateDTO = {
      action: 'create',
      payload: mapPartialRefugiToDTO(payload, 'create'),
      comment: comment || null
    };
    
    return await this.createProposal(data);
  }

  /**
   * Crea una proposta per editar un refugi existent
   * 
   * @param refugeId - ID del refugi a editar
   * @param payload - Dades a modificar del refugi (format Partial<Location> del frontend)
   * @param comment - Comentari opcional de la proposta
   * @returns La proposta creada
   * @throws Error amb missatge descriptiu en cas d'error
   */
  static async proposalEditRefuge(
    refugeId: string,
    payload: Partial<Location>,
    comment?: string
  ): Promise<RefugeProposal> {
    const data: RefugeProposalCreateDTO = {
      refuge_id: refugeId,
      action: 'update',
      payload: mapPartialRefugiToDTO(payload, 'update'),
      comment: comment || null
    };
    
    return await this.createProposal(data);
  }

  /**
   * Crea una proposta per eliminar un refugi existent
   * 
   * @param refugeId - ID del refugi a eliminar
   * @param comment - Comentari opcional de la proposta
   * @returns La proposta creada
   * @throws Error amb missatge descriptiu en cas d'error
   */
  static async proposalDeleteRefuge(
    refugeId: string,
    comment?: string
  ): Promise<RefugeProposal> {
    const data: RefugeProposalCreateDTO = {
      refuge_id: refugeId,
      action: 'delete',
      comment: comment || null
    };
    
    return await this.createProposal(data);
  }
}
