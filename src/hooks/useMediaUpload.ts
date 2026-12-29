import { useCallback, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mediaRepository } from '../repositories';
import type { MediaUploadResult, PreparedMediaFile, UploadTarget } from '../services/MediaUploadService';
import { mediaTypeOf } from '../utils/pickedMedia';
import { invalidateMediaQueries } from './mediaInvalidation';

export const MAX_FILES = 10;
export const UPLOAD_TIMEOUT_MS = 10 * 60_000;

export interface UploadMediaVariables {
  target: UploadTarget;
  refugeId?: string;
  experienceId?: string;
  renovationId?: string;
  uid?: string;
  files: PreparedMediaFile[];
}
export interface RejectedFile { name: string; code: string; mediaType: PreparedMediaFile['mediaType']; preview?: string }
export type PickResult = { status: 'picked'; files: PreparedMediaFile[]; rejected: RejectedFile[] } | { status: 'cancelled' };

const UPLOAD_ERRORS: Record<string, string> = {
  invalid_type: 'media.errors.invalidType',
  too_large: 'media.errors.tooLarge',
  too_long: 'media.errors.tooLong',
  too_many_files: 'media.errors.tooManyFiles',
  age_not_confirmed: 'media.errors.ageNotConfirmed',
  user_blocked: 'media.errors.userBlocked',
  not_owner: 'media.errors.notOwner',
  not_participant: 'media.errors.notParticipant',
  renovation_not_finished: 'media.errors.renovationNotFinished',
  too_many_pending_uploads: 'media.errors.tooManyPendingUploads',
  not_found: 'media.errors.notFound',
  rate_limited: 'contentErrors.rateLimited',
  temporarily_blocked: 'contentErrors.temporarilyBlocked',
  no_space: 'media.errors.noSpace',
};
export const getUploadErrorKey = (code?: string | null) => UPLOAD_ERRORS[code ?? ''] ?? 'media.errors.uploadFailed';

const FAILURE_REASONS = ['missing_object', 'too_large', 'invalid_type', 'processing_error', 'moderation_blocked', 'put_failed', 'missing_file'];
export const getFailureReasonKey = (reason?: string | null) => `media.failureReasons.${reason && FAILURE_REASONS.includes(reason) ? reason : 'unknown'}`;

export const getMediaErrorKey = (code?: string) => (code && FAILURE_REASONS.includes(code) ? getFailureReasonKey(code) : getUploadErrorKey(code));

export function useMediaUpload() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);
  const [isPreparing, setIsPreparing] = useState(false);

  const mutation = useMutation({
    mutationFn: (variables: UploadMediaVariables): Promise<MediaUploadResult> => {
      const { uid: _uid, ...params } = variables;
      setProgress(0);
      return mediaRepository.upload({ ...params, onProgress: setProgress });
    },
    onSuccess: (_result, variables) => invalidateMediaQueries(queryClient, { refugeId: variables.refugeId, uid: variables.uid }),
  });

  const pick = useCallback(async ({ avatar = false, limit = MAX_FILES }: { avatar?: boolean; limit?: number } = {}): Promise<PickResult> => {
    const picked = await mediaRepository.pick({ imagesOnly: avatar, limit: avatar ? 1 : limit });
    if (!picked) return { status: 'cancelled' };
    const nameOf = (index: number) => (picked[index].fileName ?? `${index + 1}`).replace(/\.[^.]+$/, '');
    const files: PreparedMediaFile[] = [];
    const rejected: RejectedFile[] = [];
    const reject = async (index: number, code: string) => {
      const preview = await mediaRepository.discard(picked[index]);
      rejected.push({ name: nameOf(index), code, mediaType: mediaTypeOf(picked[index]), ...(preview ? { preview } : null) });
    };
    setIsPreparing(true);
    try {
      for (let index = 0; index < picked.length; index += 1) {
        if (files.length >= limit) {
          await reject(index, 'too_many_files');
          continue;
        }
        try {
          files.push(await mediaRepository.prepare(picked[index], { avatar }));
        } catch (error: any) {
          await reject(index, error?.code ?? 'compression_failed');
        }
      }
    } finally {
      setIsPreparing(false);
    }
    return { status: 'picked', files, rejected };
  }, []);

  return { pick, upload: mutation.mutateAsync, progress, isPreparing, isUploading: mutation.isPending };
}
