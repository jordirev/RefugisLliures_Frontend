import { apiGet, apiPatch, apiPost } from './apiClient';
import { buildApiError, readJsonSafe } from './apiErrors';
import type { TextReportCreateDTO, TextReportDTO, TextReportResolveDTO } from './dto/TextModerationDTO';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

const DEFAULT_CODES: Record<number, string> = { 400: 'validation', 403: 'forbidden', 404: 'not_found' };
const fail = async (response: Response, message: string, knownCodes: readonly string[]) =>
  buildApiError(response, message, { knownCodes, defaultCode: DEFAULT_CODES[response.status] ?? 'unknown' });

export class TextModerationService {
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

  static async getTextReports(status: 'pending' | 'resolved' = 'pending'): Promise<TextReportDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/admin/text-reports/?status=${encodeURIComponent(status)}`);
    if (!response.ok) throw await fail(response, "No s'han pogut carregar les denúncies", []);
    const data = await readJsonSafe(response);
    return Array.isArray(data?.reports) ? data.reports : [];
  }

  static async resolveTextReport(reportId: string, body: TextReportResolveDTO): Promise<void> {
    const response = await apiPatch(`${API_BASE_URL}/admin/text-reports/${pathId(reportId)}/`, { action: body.action, statement: body.statement.trim() });
    if (!response.ok) throw await fail(response, "No s'ha pogut resoldre la denúncia", ['already_resolved', 'media_review_pending']);
  }
}
