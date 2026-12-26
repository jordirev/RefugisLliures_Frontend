import type { MediaReport, TextReport } from '../../models';

interface QueueEntry { id: string; count: number; createdAt: string; urgent: boolean }
export type ReportQueueItem = QueueEntry & ({ kind: 'media'; report: MediaReport } | { kind: 'text'; report: TextReport; reports: readonly TextReport[] });

function groupTexts(reports: readonly TextReport[]): ReportQueueItem[] {
  const groups = new Map<string, TextReport[]>();
  reports.forEach((report) => {
    const key = `${report.content_type}:${report.content_id}`;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  });
  return [...groups.values()].map((group) => {
    const reports = [...group].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    const [report] = reports;
    return { kind: 'text', id: report.id, report, reports, count: group.length, createdAt: report.created_at ?? '', urgent: group.some((item) => item.priority === 'high') };
  });
}

export const versionsOf = (reports: readonly TextReport[]) => [...new Set(reports.map((report) => report.text).filter(Boolean))];

export const complaintsOf = (reports: readonly TextReport[]) =>
  [...new Map(reports.map(({ reason, details }) => [`${reason}|${details ?? ''}`, { reason, details }])).values()];

export function buildReportQueue(media: readonly MediaReport[], texts: readonly TextReport[]): ReportQueueItem[] {
  const photos = media.map((report): ReportQueueItem => ({ kind: 'media', id: report.id, report, count: report.reports_count ?? 1, createdAt: report.created_at ?? '', urgent: report.priority === 'high' }));
  return [...photos, ...groupTexts(texts)].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.createdAt.localeCompare(a.createdAt));
}
