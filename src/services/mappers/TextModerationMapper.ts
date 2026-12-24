import type { TextReport } from '../../models';
import type { TextReportDTO } from '../dto/TextModerationDTO';

export function mapTextReportFromDTO(dto: TextReportDTO): TextReport {
  return {
    id: dto.id,
    content_type: dto.content_type,
    content_id: dto.content_id,
    text: dto.text ?? '',
    current_text: dto.current_text ?? null,
    refuge_id: dto.refuge_id ?? null,
    refuge_name: dto.refuge_name ?? null,
    content_creator_uid: dto.content_creator_uid ?? null,
    reason: dto.reason,
    details: dto.details ?? null,
    status: dto.status,
    priority: dto.priority ?? null,
    created_at: dto.created_at ?? null,
  };
}
