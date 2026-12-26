import { useMemo } from 'react';
import { useMediaReports, useTextReports } from '../../hooks/useMediaModerationQuery';
import { useAdminState } from '../../hooks/useIsAdmin';
import { capabilities } from '../../repositories';
import { buildReportQueue } from './reportQueue';

/** Tot el que hi ha pendent de revisar. Si només falla una de les dues llistes, l'altra es veu igualment. */
export function useReportQueue() {
  const admin = useAdminState();
  const isAdmin = admin === true;
  const media = useMediaReports('pending', isAdmin);
  const texts = useTextReports('pending', isAdmin && capabilities.reportText);
  // Sense ser admin no s'ensenya ni la còpia desada
  const items = useMemo(() => (isAdmin ? buildReportQueue(media.data ?? [], texts.data ?? []) : []), [isAdmin, media.data, texts.data]);
  const failedMedia = media.isError && !media.data;
  const failedTexts = texts.isError && !texts.data;
  return {
    items,
    isLoading: admin === undefined || media.isLoading || texts.isLoading,
    failed: failedMedia && failedTexts ? ('all' as const) : failedMedia ? ('media' as const) : failedTexts ? ('texts' as const) : null,
    refetch: () => {
      if (failedMedia) void media.refetch();
      if (failedTexts) void texts.refetch();
    },
  };
}
