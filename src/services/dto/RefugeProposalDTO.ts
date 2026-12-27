import { RefugiBodyDTO, RefugiDTO } from './RefugiDTO';

export interface RefugeProposalDTO {
  id: string;
  refuge_id: string | null;
  refuge_snapshot: Partial<RefugiDTO> | null;
  action: 'create' | 'update' | 'delete';
  payload: Partial<RefugiBodyDTO> | null;
  comment: string | null;
  status: 'pending' | 'approved' | 'rejected';
  creator_uid: string;
  created_at: string;
  reviewer_uid: string | null;
  reviewed_at: string | null;
  rejection_reason?: string | null;
}

export interface RefugeProposalCreateDTO {
  refuge_id?: string | null;
  action: 'create' | 'update' | 'delete';
  payload?: Partial<RefugiBodyDTO> | null;
  comment?: string | null;
}

export interface RefugeProposalRejectDTO {
  reason?: string;
}
