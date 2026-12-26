import type { MediaReport, TextReport } from '../../models';

interface QueueEntry { id: string; count: number; createdAt: string; urgent: boolean }
export type ReportQueueItem = QueueEntry & ({ kind: 'media'; report: MediaReport } | { kind: 'text'; report: TextReport; /** Totes les del mateix text, de la més nova a la més antiga: es resolen de cop i s'han de veure totes. */ reports: readonly TextReport[] });

/** Diverses persones poden denunciar el mateix text, i es resolen totes de cop: a la llista surten juntes. */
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

/** Els textos diferents que es van denunciar, del més nou al més antic: l'autor el pot haver canviat entremig. */
export const versionsOf = (reports: readonly TextReport[]) => [...new Set(reports.map((report) => report.text).filter(Boolean))];

/** Els motius, sense repetir-ne cap que digui el mateix. */
export const complaintsOf = (reports: readonly TextReport[]) =>
  [...new Map(reports.map(({ reason, details }) => [`${reason}|${details ?? ''}`, { reason, details }])).values()];

/** Fotos i textos denunciats en una sola llista: primer el més greu i després el més recent. */
export function buildReportQueue(media: readonly MediaReport[], texts: readonly TextReport[]): ReportQueueItem[] {
  const photos = media.map((report): ReportQueueItem => ({ kind: 'media', id: report.id, report, count: report.reports_count ?? 1, createdAt: report.created_at ?? '', urgent: report.priority === 'high' }));
  return [...photos, ...groupTexts(texts)].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.createdAt.localeCompare(a.createdAt));
}
