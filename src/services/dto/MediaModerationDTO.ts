import { ImageMetadataDTO } from './RefugiDTO';

export interface MediaReportCreateDTO {
  refuge_id: string;
  media_key: string;
  reason: string;
  details?: string;
}

export interface MediaReportDTO {
  id: string;
  /** null si el refugi s'ha esborrat o és una denúncia d'avatar/automàtica */
  refuge_id: string | null;
  media_key: string;
  reason: string;
  details?: string | null;
  status: string;
  /** 'system' (automàtica) o 'unknown' (denunciant anonimitzat) */
  reporter_uid?: string | null;
  media_creator_uid?: string | null;
  creator_uid?: string | null;
  priority?: string | null;
  reports_count?: number | null;
  created_at?: string | null;
  resolved_at?: string | null;
  resolution_action?: string | null;
  action?: string | null;
  statement?: string | null;
  media?: ImageMetadataDTO | null;
}

export interface MediaReportResolveDTO {
  action: 'dismiss' | 'remove' | 'remove_and_strike';
  statement: string;
}

export interface ModerationNoticeDTO {
  id: string;
  uid?: string | null;
  type?: string | null;
  report_id?: string | null;
  automated?: boolean | null;
  redress?: string | null;
  content_type?: string | null;
  content_id?: string | null;
  media_key?: string | null;
  refuge_id?: string | null;
  action?: string | null;
  reason?: string | null;
  statement?: string | null;
  strikes?: number | null;
  created_at?: string | null;
}
