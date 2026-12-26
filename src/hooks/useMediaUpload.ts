/**
 * Pujada de fotos i vídeos (refugi, experiència i avatar):
 * tria → llista blanca i compressió → upload-intents → PUT directe → confirm → invalidacions.
 *
 * La declaració de drets la fa la pantalla amb el text que hi ha a sobre del botó de publicar;
 * `upload` en deixa constància abans d'enviar res.
 */
import { useCallback, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mediaRepository } from '../repositories';
import { confirmRightsForSession } from '../services/mediaSession';
import type { MediaUploadResult, PreparedMediaFile, UploadTarget } from '../services/MediaUploadService';
import { invalidateMediaQueries } from './mediaInvalidation';

export const MAX_FILES = 10;
/** Un vídeo de 50 MB amb poca cobertura pot trigar molt més que la resta d'accions. */
export const UPLOAD_TIMEOUT_MS = 10 * 60_000;

export interface UploadMediaVariables {
  target: UploadTarget;
  refugeId?: string;
  experienceId?: string;
  /** UID de l'usuari actual, per invalidar-ne el comptador de fotos. */
  uid?: string;
  files: PreparedMediaFile[];
}
/** Fitxer que no s'enviarà i per què (codi d'error). */
export interface RejectedFile { name: string; code: string }
export type PickResult = { status: 'picked'; files: PreparedMediaFile[]; rejected: RejectedFile[] } | { status: 'cancelled' };

const UPLOAD_ERRORS: Record<string, string> = {
  invalid_type: 'media.errors.invalidType',
  too_large: 'media.errors.tooLarge',
  too_long: 'media.errors.tooLong',
  too_many_files: 'media.errors.tooManyFiles',
  age_not_confirmed: 'media.errors.ageNotConfirmed',
  user_blocked: 'media.errors.userBlocked',
  not_owner: 'media.errors.notOwner',
  too_many_pending_uploads: 'media.errors.tooManyPendingUploads',
  not_found: 'media.errors.notFound',
  rate_limited: 'contentErrors.rateLimited',
  temporarily_blocked: 'contentErrors.temporarilyBlocked',
  no_space: 'media.errors.noSpace',
};
/** Clau i18n d'un codi d'error de pujada (client o backend). */
export const getUploadErrorKey = (code?: string | null) => UPLOAD_ERRORS[code ?? ''] ?? 'media.errors.uploadFailed';

const FAILURE_REASONS = ['missing_object', 'too_large', 'invalid_type', 'processing_error', 'moderation_blocked', 'put_failed', 'missing_file'];
/** Clau i18n del motiu pel qual un fitxer ja enviat no s'ha publicat. */
export const getFailureReasonKey = (reason?: string | null) => `media.failureReasons.${reason && FAILURE_REASONS.includes(reason) ? reason : 'unknown'}`;

/** Clau i18n d'una cosa pendent que no s'ha pogut enviar: el motiu pot ser del fitxer o de tota la pujada. */
export const getMediaErrorKey = (code?: string) => (code && FAILURE_REASONS.includes(code) ? getFailureReasonKey(code) : getUploadErrorKey(code));

export function useMediaUpload() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);
  const [isPreparing, setIsPreparing] = useState(false);

  const mutation = useMutation({
    mutationFn: (variables: UploadMediaVariables): Promise<MediaUploadResult> => {
      const { uid: _uid, ...params } = variables;
      setProgress(0);
      confirmRightsForSession();
      return mediaRepository.upload({ ...params, onProgress: setProgress });
    },
    onSuccess: (_result, variables) => invalidateMediaQueries(queryClient, { refugeId: variables.refugeId, uid: variables.uid }),
  });

  /** Obre la galeria i torna els fitxers comprimits; els que no s'accepten surten a `rejected`. */
  const pick = useCallback(async ({ avatar = false, limit = MAX_FILES }: { avatar?: boolean; limit?: number } = {}): Promise<PickResult> => {
    const picked = await mediaRepository.pick({ imagesOnly: avatar, limit: avatar ? 1 : limit });
    if (!picked) return { status: 'cancelled' };
    const nameOf = (index: number) => (picked[index].fileName ?? `${index + 1}`).replace(/\.[^.]+$/, '');
    const files: PreparedMediaFile[] = [];
    const rejected: RejectedFile[] = [];
    setIsPreparing(true);
    try {
      // D'un en un: comprimir diversos vídeos alhora deixa el telèfon sense memòria
      for (let index = 0; index < picked.length; index += 1) {
        if (files.length >= limit) {
          rejected.push({ name: nameOf(index), code: 'too_many_files' });
          continue;
        }
        try {
          files.push(await mediaRepository.prepare(picked[index], { avatar }));
        } catch (error: any) {
          rejected.push({ name: nameOf(index), code: error?.code ?? 'compression_failed' });
        }
      }
    } finally {
      setIsPreparing(false);
    }
    return { status: 'picked', files, rejected };
  }, []);

  return { pick, upload: mutation.mutateAsync, progress, isPreparing, isUploading: mutation.isPending };
}
