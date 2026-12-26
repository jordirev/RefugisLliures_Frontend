import { useCallback, useState } from 'react';
import { MAX_FILES, useMediaUpload } from '../../hooks/useMediaUpload';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';

const KNOWN = ['too_long', 'too_large', 'invalid_type', 'too_many_files'];

/** Fitxers triats per publicar, amb els avisos dels que no s'enviaran. */
export function useMediaPicker() {
  const { t } = useTranslation();
  const { pick, isPreparing } = useMediaUpload();
  const [files, setFiles] = useState<PreparedMediaFile[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const add = useCallback(async () => {
    const result = await pick({ limit: MAX_FILES - files.length });
    if (result.status !== 'picked') return;
    setFiles((current) => [...current, ...result.files]);
    setWarnings(result.rejected.map(({ name, code }) => t(`photo.rejected.${KNOWN.includes(code) ? code : 'other'}`, { name })));
  }, [files.length, pick, t]);
  const remove = useCallback((uri: string) => setFiles((current) => current.filter((file) => file.uri !== uri)), []);
  const move = useCallback((uri: string, to: number) => setFiles((current) => {
    const from = current.findIndex((file) => file.uri === uri);
    if (from < 0 || to < 0 || to >= current.length || to === from) return current;
    const next = [...current];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }), []);
  return { files, warnings, add, remove, move, isPreparing, isFull: files.length >= MAX_FILES };
}
export type MediaPicker = ReturnType<typeof useMediaPicker>;
