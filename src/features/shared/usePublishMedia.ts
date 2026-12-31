import { useSnackbar } from '../../design-system';
import { getFailureReasonKey, getUploadErrorKey, MAX_FILES, UPLOAD_TIMEOUT_MS } from '../../hooks/useMediaUpload';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';
import type { MediaPlace } from './outbox';
import { useSendMedia } from './useSendMedia';
import { useQueuedText } from './useUnsent';

export function usePublishMedia(place: MediaPlace, files: PreparedMediaFile[]) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { sendMedia, progress, isUploading } = useSendMedia();
  const queuedText = useQueuedText();
  /** Torna si ja ha dit alguna cosa: que esperen connexió o que n'ha fallat alguna. */
  const publish = async (): Promise<boolean> => {
    const { uploaded, failed, queued } = await sendMedia(place, files);
    if (!failed.length) {
      if (queued) show(queuedText);
      return queued;
    }
    const reason = t(getFailureReasonKey(failed[0].reason)).toLowerCase();
    if (!uploaded.length && !queued) throw Object.assign(new Error(reason), { uploadReason: reason });
    show(t('photo.upload.partial', { uploaded: uploaded.length, failed: failed.length, reason }), undefined, 'warning');
    return true;
  };
  return {
    publish,
    note: isUploading && progress > 0 ? t('photo.upload.progress', { percent: Math.round(progress * 100) }) : undefined,
    timeoutMs: UPLOAD_TIMEOUT_MS,
    errorText: (error: any): string => error?.uploadReason ?? t(getUploadErrorKey(error?.code), { max: MAX_FILES, seconds: 60 }),
  };
}
