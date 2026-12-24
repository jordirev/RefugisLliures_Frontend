/**
 * DTOs de les denúncies de textos
 */
export type TextContentTypeDTO = 'experience' | 'doubt' | 'answer';

/** Cos de POST /api/text-reports/ */
export interface TextReportCreateDTO {
  content_type: TextContentTypeDTO;
  content_id: string;
  reason: string;
  details?: string;
}

/** Element de GET /api/admin/text-reports/ */
export interface TextReportDTO {
  id: string;
  content_type: TextContentTypeDTO;
  content_id: string;
  /** El text quan es va denunciar. Buit si es va descartar i l'autor ja no té compte */
  text: string;
  /** El text d'ara; null si ja no existeix */
  current_text?: string | null;
  removed_text?: string | null;
  refuge_id: string | null;
  refuge_name?: string | null;
  /** 'unknown' si el denunciant ha esborrat el compte */
  reporter_uid?: string | null;
  content_creator_uid?: string | null;
  reason: string;
  details?: string | null;
  status: string;
  priority?: string | null;
  created_at?: string | null;
  resolved_at?: string | null;
  resolved_by?: string | null;
  action?: string | null;
  statement?: string | null;
}

/** Cos de PATCH /api/admin/text-reports/{id}/ */
export interface TextReportResolveDTO {
  action: 'dismiss' | 'remove' | 'remove_and_strike';
  statement: string;
}
