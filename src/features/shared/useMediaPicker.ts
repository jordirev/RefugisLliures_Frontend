import { useCallback, useState } from 'react';
import { MAX_FILES, useMediaUpload, type RejectedFile } from '../../hooks/useMediaUpload';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';

const KNOWN = ['too_long', 'too_large', 'invalid_type', 'too_many_files'];

export interface RejectedTile extends RejectedFile { reason: string }

export function useMediaPicker() {
  const { t } = useTranslation();
  const { pick, isPreparing } = useMediaUpload();
  const [files, setFiles] = useState<PreparedMediaFile[]>([]);
  const [rejected, setRejected] = useState<RejectedTile[]>([]);
  const add = useCallback(async () => {
    const result = await pick({ limit: MAX_FILES - files.length });
    if (result.status !== 'picked') return;
    setFiles((current) => [...current, ...result.files]);
    setRejected(result.rejected.map((file) => ({ ...file, reason: t(`photo.rejected.${KNOWN.includes(file.code) ? file.code : 'other'}`, { name: file.name }) })));
  }, [files.length, pick, t]);
  const remove = useCallback((uri: string) => setFiles((current) => current.filter((file) => file.uri !== uri)), []);
  const removeRejected = useCallback((file: RejectedTile) => setRejected((current) => current.filter((item) => item !== file)), []);
  const move = useCallback((uri: string, to: number) => setFiles((current) => {
    const from = current.findIndex((file) => file.uri === uri);
    if (from < 0 || to < 0 || to >= current.length || to === from) return current;
    const next = [...current];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }), []);
  return { files, rejected, add, remove, removeRejected, move, isPreparing, isFull: files.length >= MAX_FILES };
}
export type MediaPicker = ReturnType<typeof useMediaPicker>;
