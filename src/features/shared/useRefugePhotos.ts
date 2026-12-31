import { useMemo } from 'react';
import { useRefugeMedia } from '../../hooks/useRefugeMediaQuery';
import type { ImageMetadata } from '../../models';
import { photoDate } from './photoGroups';
import { isHidden } from './refugeView';
import { useHiddenIds } from './useUndoableRemoval';

const newestFirst = (a: ImageMetadata, b: ImageMetadata) => photoDate(b).localeCompare(photoDate(a));

export function useRefugePhotos(id: string | undefined, renovationId?: string) {
  const query = useRefugeMedia(id);
  const hidden = useHiddenIds();
  const photos = useMemo(
    () => (query.data ?? []).filter((photo) => !isHidden(photo, hidden) && (!renovationId || photo.renovation_id === renovationId)).sort(newestFirst),
    [hidden, query.data, renovationId],
  );
  return { ...query, photos };
}
