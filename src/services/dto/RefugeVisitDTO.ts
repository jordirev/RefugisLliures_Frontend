export interface RefugeVisitListItemDTO {
  date: string;
  refuge_id: string;
  total_visitors: number;
  is_visitor: boolean;
  num_visitors: number;
}

export interface RefugeVisitsResponseDTO {
  result: RefugeVisitListItemDTO[];
}

export interface UserVisitsResponseDTO {
  result: RefugeVisitListItemDTO[];
}

export interface CreateRefugeVisitRequestDTO {
  num_visitors: number;
}

export interface CreateRefugeVisitResponseDTO {
  message: string;
  visit: RefugeVisitListItemDTO;
}

export interface UpdateRefugeVisitRequestDTO {
  num_visitors: number;
}

export interface UpdateRefugeVisitResponseDTO {
  message: string;
  visit: RefugeVisitListItemDTO;
}

export interface DeleteRefugeVisitResponseDTO {
  message: string;
}

export interface RefugeVisitErrorResponseDTO {
  error: string;
  message?: string;
}
