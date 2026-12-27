import { useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCreateExperience } from '../../hooks/useExperiencesQuery';
import { useMediaUpload } from '../../hooks/useMediaUpload';
import { isRetriable, type CreateExperienceInput, type MediaUploadResult, type PreparedMediaFile } from '../../repositories';
import { confirmRightsForSession } from '../../services/mediaSession';
import { serverStatus } from '../../services/serverStatus';
import { enqueue, hasNotArrived } from './outbox';
import { sendOrQueue } from './sendOrQueue';

/**
 * Publica fotos i vídeos ara o, si no poden arribar al servidor, els desa per pujar-los després.
 * Si la connexió cau a mitges, només es desen els que faltaven.
 */
export function useSendMedia() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { upload, progress, isUploading } = useMediaUpload();
  const sendMedia = useCallback(async (target: { refugeId: string; experienceId?: string }, files: PreparedMediaFile[]) => {
    const nothing: MediaUploadResult = { uploaded: [], failed: [], unsent: files };
    const { uploaded, failed, unsent = [] } = (await serverStatus.isUnreachable())
      ? nothing
      : await upload({ ...target, target: target.experienceId ? 'experience' : 'refuge', uid, files }).catch(async (error) => {
        if (await hasNotArrived(error)) return nothing;
        throw error;
      });
    if (unsent.length) await enqueue({ kind: 'media', ...target, files: unsent });
    return { uploaded, failed: failed.filter((item) => !isRetriable(item)), queued: unsent.length > 0 };
  }, [uid, upload]);
  return { sendMedia, progress, isUploading };
}

/** Publica una experiència nova i les seves fotos. Si les fotos fallen, el text ja hi és i no es desfà. */
export function useSendExperience() {
  const { mutateAsync: create } = useCreateExperience();
  const { sendMedia } = useSendMedia();
  return useCallback(async (input: CreateExperienceInput, files: PreparedMediaFile[]): Promise<{ queued: boolean; mediaFailed: boolean }> => {
    const refugeId = input.refuge_id;
    if (files.length) confirmRightsForSession();
    let experienceId = '';
    const state = await sendOrQueue({ kind: 'experience', refugeId, input, ...(files.length ? { files } : null) }, async () => {
      const answer = await create(input);
      experienceId = answer.experience.id;
      return answer;
    });
    if (state === 'queued' || !files.length) return { queued: state === 'queued', mediaFailed: false };
    try {
      const { failed, queued } = await sendMedia({ refugeId, experienceId }, files);
      return { queued, mediaFailed: failed.length > 0 };
    } catch (error) {
      console.error("Error pujant els fitxers de l'experiència:", error);
      return { queued: false, mediaFailed: true };
    }
  }, [create, sendMedia]);
}
