/**
 * Denúncies de textos (experiències, dubtes i respostes). Les de fotos són a `MediaModerationService`.
 */
import { apiGet, apiPatch, apiPost } from './apiClient';
import { buildApiError, readJsonSafe } from './apiErrors';
import type { TextReportCreateDTO, TextReportDTO, TextReportResolveDTO } from './dto/TextModerationDTO';

const API_BASE_URL = 'https://refugislliures-backend.onrender.com/api';

const DEFAULT_CODES: Record<number, string> = { 400: 'validation', 403: 'forbidden', 404: 'not_found' };
const fail = async (response: Response, message: string, knownCodes: readonly string[]) =>
  buildApiError(response, message, { knownCodes, defaultCode: DEFAULT_CODES[response.status] ?? 'unknown' });

export class TextModerationService {
  /**
   * Denuncia un text.
   * POST /api/text-reports/
   * @throws ApiError amb codi `own_content`, `user_blocked`, `age_not_confirmed` o `profile_required` (403),
   *         `not_found` (404), `already_reported` (409) o `validation` (400)
   */
  static async reportText(body: TextReportCreateDTO): Promise<void> {
    const details = body.details?.trim();
    const response = await apiPost(`${API_BASE_URL}/text-reports/`, {
      content_type: body.content_type,
      content_id: body.content_id,
      reason: body.reason,
      ...(details ? { details } : null),
    });
    if (!response.ok) throw await fail(response, "No s'ha pogut enviar la denúncia", ['own_content', 'user_blocked', 'age_not_confirmed', 'profile_required', 'already_reported', 'not_found']);
  }

  /**
   * Denúncies de textos per a admins.
   * GET /api/admin/text-reports/?status=pending|resolved
   */
  static async getTextReports(status: 'pending' | 'resolved' = 'pending'): Promise<TextReportDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/admin/text-reports/?status=${encodeURIComponent(status)}`);
    if (!response.ok) throw await fail(response, "No s'han pogut carregar les denúncies", []);
    const data = await readJsonSafe(response);
    return Array.isArray(data?.reports) ? data.reports : [];
  }

  /**
   * Resol una denúncia, i totes les que hi ha del mateix text.
   * PATCH /api/admin/text-reports/{id}/
   * @throws ApiError amb codi `already_resolved` o `media_review_pending` (409), o `not_found` (404)
   */
  static async resolveTextReport(reportId: string, body: TextReportResolveDTO): Promise<void> {
    const response = await apiPatch(`${API_BASE_URL}/admin/text-reports/${encodeURIComponent(reportId)}/`, { action: body.action, statement: body.statement.trim() });
    if (!response.ok) throw await fail(response, "No s'ha pogut resoldre la denúncia", ['already_resolved', 'media_review_pending']);
  }
}
