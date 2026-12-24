import { useMemo } from 'react';
import { useMediaReports, useTextReports } from '../../hooks/useMediaModerationQuery';
import { capabilities } from '../../repositories';
import { buildReportQueue } from './reportQueue';

/** Tot el que hi ha pendent de revisar. Si només falla una de les dues llistes, l'altra es veu igualment. */
export function useReportQueue(enabled = true) {
  const media = useMediaReports('pending', enabled);
  const texts = useTextReports('pending', enabled && capabilities.reportText);
  const items = useMemo(() => buildReportQueue(media.data ?? [], texts.data ?? []), [media.data, texts.data]);
  const failedMedia = media.isError && !media.data;
  const failedTexts = texts.isError && !texts.data;
  return {
    items,
    isLoading: media.isLoading || texts.isLoading,
    failed: failedMedia && failedTexts ? ('all' as const) : failedMedia ? ('media' as const) : failedTexts ? ('texts' as const) : null,
    refetch: () => {
      if (failedMedia) void media.refetch();
      if (failedTexts) void texts.refetch();
    },
  };
}
