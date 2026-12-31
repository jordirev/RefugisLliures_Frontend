import { Renovation } from '../../models'
import { RenovationDTO } from '../dto/RenovationDTO';

export function mapRenovationFromDTO(renovationDTO: RenovationDTO): Renovation {
  return {
    id: renovationDTO.id,
    creator_uid: renovationDTO.creator_uid,
    refuge_id: renovationDTO.refuge_id,
    ini_date: renovationDTO.ini_date,
    fin_date: renovationDTO.fin_date,
    description: renovationDTO.description,
    materials_needed: renovationDTO.materials_needed || null,
    group_link: renovationDTO.group_link ?? undefined,
    participants_uids: renovationDTO.participants_uids || [],
    ...(renovationDTO.finished_at ? { finished_at: renovationDTO.finished_at } : null),
  };
}