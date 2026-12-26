import { RefugeVisit } from '../../models';
import { RefugeVisitListItemDTO } from '../dto/RefugeVisitDTO';

export function mapRefugeVisitFromDTO(dto: RefugeVisitListItemDTO): RefugeVisit {
  return {
    date: dto.date,
    refuge_id: dto.refuge_id,
    total_visitors: dto.total_visitors,
    is_visitor: dto.is_visitor,
    num_visitors: dto.num_visitors,
  };
}

export function mapRefugeVisitsFromDTO(dtos: RefugeVisitListItemDTO[]): RefugeVisit[] {
  return dtos.map(mapRefugeVisitFromDTO);
}
