export const POSSIBLE_DUPLICATES_CODE = 'possible_duplicates';

export const LINK_ALREADY_USED_CODE = 'link_already_used';
export const REFUGE_NOT_FOUND_CODE = 'refuge_not_found';
export const ALREADY_REVIEWED_CODE = 'already_reviewed';
export const ALREADY_CONFIRMED_CODE = 'proposal_already_confirmed';
export const PROPOSAL_NOT_FOUND_CODE = 'proposal_not_found';

export interface PossibleDuplicate {
  id: string;
  name: string;
  distance_m: number;
}
