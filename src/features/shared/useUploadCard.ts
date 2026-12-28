import { useEffect, useState, useSyncExternalStore } from 'react';
import { useDelayed } from '../../design-system';
import { onOutboxFlushed, onUploading, unsent, uploading, type Uploading } from './outbox';
import { useIsCutOff } from './useConnectivity';

const DONE_MS = 3000;

export type UploadCardState = Uploading | 'done';

export const useUploading = () => useSyncExternalStore(onUploading, uploading, uploading);

export function useUploadCard(): UploadCardState | null {
  const now = useUploading();
  const isCutOff = useIsCutOff();
  const isShown = useDelayed(!!now && !isCutOff);
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onOutboxFlushed(({ sent, failed }) => {
      if (!sent || failed) return;
      void unsent().then((left) => {
        if (left.some((item) => !item.failed)) return;
        clearTimeout(timer);
        setIsDone(true);
        timer = setTimeout(() => setIsDone(false), DONE_MS);
      });
    });
    return () => { stop(); clearTimeout(timer); };
  }, []);
  if (isShown) return now;
  return isDone ? 'done' : null;
}
