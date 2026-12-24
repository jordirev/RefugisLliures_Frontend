import type { MediaReport, TextReport } from '../../models';

interface QueueEntry { id: string; count: number; createdAt: string; urgent: boolean }
export type ReportQueueItem = QueueEntry & ({ kind: 'media'; report: MediaReport } | { kind: 'text'; report: TextReport });

/** Diverses persones poden denunciar el mateix text, i es resolen totes de cop: a la llista surten juntes. */
function groupTexts(reports: readonly TextReport[]): ReportQueueItem[] {
  const groups = new Map<string, TextReport[]>();
  reports.forEach((report) => {
    const key = `${report.content_type}:${report.content_id}`;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  });
  return [...groups.values()].map((group) => {
    const report = [...group].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0];
    return { kind: 'text', id: report.id, report, count: group.length, createdAt: report.created_at ?? '', urgent: group.some((item) => item.priority === 'high') };
  });
}

/** Fotos i textos denunciats en una sola llista: primer el més greu i després el més recent. */
export function buildReportQueue(media: readonly MediaReport[], texts: readonly TextReport[]): ReportQueueItem[] {
  const photos = media.map((report): ReportQueueItem => ({ kind: 'media', id: report.id, report, count: report.reports_count ?? 1, createdAt: report.created_at ?? '', urgent: report.priority === 'high' }));
  return [...photos, ...groupTexts(texts)].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.createdAt.localeCompare(a.createdAt));
}
