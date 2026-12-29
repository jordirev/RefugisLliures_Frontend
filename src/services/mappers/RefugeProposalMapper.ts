import { PLACE_FIELDS, RefugeProposal, RefugeProposalAction, RefugeProposalStatus } from '../../models';
import { RefugeProposalDTO } from '../dto/RefugeProposalDTO';
import { mapRefugiFromDTO } from './RefugiMapper';
import { RefugiDTO } from '../dto/RefugiDTO';
import { cleanProposalPayload, cleanSnapshot } from './proposalFields';

const textOrNull = <T,>(value: T): T | null => (value === undefined || typeof value === 'string' ? value : null);

const mapStatus = (status: string): RefugeProposalStatus => (status === 'to_check' || status === 'approved' || status === 'rejected' ? status : 'pending');

function mapSnapshotFromDTO(raw: Partial<RefugiDTO> | null): any {
  if (!raw || typeof raw !== 'object') return null;
  const dto = cleanSnapshot(raw);
  
  try {
    if (dto.coord && dto.name) {
      return mapRefugiFromDTO(dto as RefugiDTO);
    }
    
    return dto;
  } catch (error) {
    console.error('[RefugeProposalMapper] Error mapping snapshot:', error);
    return dto;
  }
}

export function mapRefugeProposalFromDTO(dto: RefugeProposalDTO): RefugeProposal {
  try {
    const { payload, unreadable } = cleanProposalPayload(dto.payload);
    return {
      id: dto.id,
      refuge_id: dto.refuge_id,
      refuge_snapshot: mapSnapshotFromDTO(dto.refuge_snapshot),
      action: dto.action as RefugeProposalAction,
      payload,
      ...(unreadable.length ? { unreadable_fields: unreadable } : null),
      comment: textOrNull(dto.comment),
      status: mapStatus(dto.status),
      creator_uid: dto.creator_uid,
      created_at: dto.created_at,
      reviewer_uid: dto.reviewer_uid,
      reviewed_at: dto.reviewed_at,
      rejection_reason: textOrNull(dto.rejection_reason),
      ...(Array.isArray(dto.fields_to_check) && dto.fields_to_check.length ? { fields_to_check: PLACE_FIELDS.filter((field) => dto.fields_to_check!.includes(field)) } : null),
    };
  } catch (error) {
    console.error('[RefugeProposalMapper] Error mapping proposal:', dto.id, error);
    throw error;
  }
}

export function mapRefugeProposalsFromDTO(dtos: RefugeProposalDTO[]): RefugeProposal[] {
  return dtos.map(mapRefugeProposalFromDTO);
}
