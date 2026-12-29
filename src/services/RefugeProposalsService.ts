import { RefugeProposal, Location, ProposalChanges, RefugeProposalStatus } from '../models';
import { 
  RefugeProposalConfirmDTO,
  RefugeProposalDTO, 
  RefugeProposalCreateDTO, 
  RefugeProposalRejectDTO 
} from './dto/RefugeProposalDTO';
import { mapRefugeProposalFromDTO, mapRefugeProposalsFromDTO } from './mappers/RefugeProposalMapper';
import { mapPartialRefugiToDTO } from './mappers/RefugiMapper';
import { apiDelete, apiGet, apiPost } from './apiClient';
import { ApiError, COMMON_FAILURES, contentWriteError, detailLines, extractApiErrorCode, failure, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';
import { ALREADY_CONFIRMED_CODE, ALREADY_REVIEWED_CODE, LINK_ALREADY_USED_CODE, POSSIBLE_DUPLICATES_CODE, PROPOSAL_NOT_FOUND_CODE, REFUGE_NOT_FOUND_CODE, type PossibleDuplicate } from './proposalCodes';

export * from './proposalCodes';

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

function throwIfDuplicated(status: number, body: any): void {
  if (status === 409 && extractApiErrorCode(body, [POSSIBLE_DUPLICATES_CODE])) {
    throw new PossibleDuplicatesError(body.message || body.error, parsePossibleDuplicates(body.possible_duplicates), body);
  }
}

const REVIEW_NOT_FOUND = "No s'ha trobat la proposta especificada";
const ALREADY_CONFIRMED = 'Aquesta proposta ja està confirmada';
const ALREADY_REVIEWED = 'Aquesta proposta ja ha estat revisada anteriorment';

async function isGone(response: Response): Promise<boolean> {
  return response.status === 404 && extractApiErrorCode(await readJsonSafe(response), [PROPOSAL_NOT_FOUND_CODE]) !== null;
}

async function withdraw(response: Response, other: string): Promise<void> {
  if (response.ok || (await isGone(response))) return;
  if (response.status === 404) throw new Error(other);
  if (response.status === 409) throw new ApiError(ALREADY_REVIEWED, ALREADY_REVIEWED_CODE, 409);
  throw await failure(response, { fixed: COMMON_FAILURES, other });
}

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
  static async createProposal(data: RefugeProposalCreateDTO): Promise<RefugeProposal> {
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/`, data);
    if (response.status === 403) throw await contentWriteError(response, 'Forbidden');
    if (!response.ok) {
      const body = await readJsonSafe(response);
      throwIfDuplicated(response.status, body);
      if (response.status === 400 && body?.details) throw new Error(`Dades invàlides: ${detailLines(body.details).join('; ')}`);
      throw await failure(response, {
        fixed: COMMON_FAILURES,
        fallback: { 400: 'Dades invàlides per crear la proposta' },
        other: "No s'ha pogut crear la proposta",
      }, body);
    }
    return mapRefugeProposalFromDTO(await response.json());
  }

  static async listProposals(status?: RefugeProposalStatus): Promise<RefugeProposal[]> {
    return fetchProposals('refuges-proposals', { status }, {
      403: 'No tens permisos per veure les propostes. Només els administradors poden accedir a aquesta funcionalitat.',
    }, "No s'han pogut carregar les propostes");
  }

  static async listMyProposals(): Promise<RefugeProposal[]> {
    return fetchProposals('my-refuges-proposals', {}, {}, "No s'han pogut carregar les teves propostes");
  }

  static async confirmProposal(proposalId: string, { payload, comment }: ProposalChanges): Promise<RefugeProposal> {
    const data: RefugeProposalConfirmDTO = { payload: mapPartialRefugiToDTO(payload, 'update'), ...(comment === undefined ? null : { comment }) };
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/confirm/`, data);
    if (response.status === 403) throw await contentWriteError(response, 'Forbidden');
    if (response.status === 409) {
      const body = await readJsonSafe(response);
      throwIfDuplicated(response.status, body);
      throw new ApiError(body?.message || ALREADY_CONFIRMED, ALREADY_CONFIRMED_CODE, 409, body);
    }
    if (await isGone(response)) throw new ApiError(REVIEW_NOT_FOUND, PROPOSAL_NOT_FOUND_CODE, 404);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 404: REVIEW_NOT_FOUND },
        fallback: { 400: 'Dades invàlides per confirmar la proposta' },
        other: "No s'ha pogut confirmar la proposta",
      });
    }
    return mapRefugeProposalFromDTO(await response.json());
  }

  static async approveProposal(proposalId: string): Promise<boolean> {
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/approve/`, {});
    if (response.status === 409) {
      const body = await readJsonSafe(response);
      const code = extractApiErrorCode(body, [LINK_ALREADY_USED_CODE, REFUGE_NOT_FOUND_CODE]);
      throw code ? new ApiError(body.message || body.error, code, 409, body) : new ApiError(ALREADY_REVIEWED, ALREADY_REVIEWED_CODE, 409, body);
    }
    if (await isGone(response)) throw new ApiError(REVIEW_NOT_FOUND, PROPOSAL_NOT_FOUND_CODE, 404);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 403: 'No tens permisos per aprovar propostes. Només els administradors poden fer aquesta acció.', 404: REVIEW_NOT_FOUND },
        fallback: { 400: 'Paràmetres invàlids' },
        other: "No s'ha pogut aprovar la proposta",
      });
    }
    return true;
  }

  static async rejectProposal(proposalId: string, reason?: string): Promise<boolean> {
    const body: RefugeProposalRejectDTO = reason ? { reason } : {};
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/reject/`, body);
    if (await isGone(response)) throw new ApiError(REVIEW_NOT_FOUND, PROPOSAL_NOT_FOUND_CODE, 404);
    if (!response.ok) {
      throw await failure(response, {
        fixed: { ...COMMON_FAILURES, 403: 'No tens permisos per rebutjar propostes. Només els administradors poden fer aquesta acció.', 404: REVIEW_NOT_FOUND, 409: ALREADY_REVIEWED },
        fallback: { 400: 'Paràmetres invàlids' },
        other: "No s'ha pogut rebutjar la proposta",
      });
    }
    return true;
  }

  static async cancelProposal(proposalId: string): Promise<void> {
    const response = await apiPost(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/cancel/`, {});
    await withdraw(response, "No s'ha pogut cancel·lar la proposta");
  }

  static async removeProposal(proposalId: string): Promise<void> {
    await withdraw(await apiDelete(`${API_BASE_URL}/refuges-proposals/${pathId(proposalId)}/`), "No s'ha pogut eliminar la proposta");
  }

  static async proposalCreateRefuge(
    payload: Location,
    comment?: string,
    completeMissing = false,
  ): Promise<RefugeProposal> {
    const data: RefugeProposalCreateDTO = {
      action: 'create',
      payload: mapPartialRefugiToDTO(payload, 'create'),
      comment: comment || null,
      ...(completeMissing ? { complete_missing: true } : null),
    };
    
    return await this.createProposal(data);
  }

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
