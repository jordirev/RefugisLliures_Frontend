import { QueryClient, type Query } from '@tanstack/react-query';
import { queryKeys } from '../config/queryClient';
import type { Experience, ImageMetadata, Location } from '../models';

const isSavedList = ({ queryKey }: Pick<Query, 'queryKey'>) => queryKey[0] === 'users' && (queryKey[2] === 'favouriteRefuges' || queryKey[2] === 'visitedRefuges');

export function dropMedia(queryClient: QueryClient, refugeId: string, isGone: (media: ImageMetadata) => boolean) {
  const kept = (media: ImageMetadata) => !isGone(media);
  const without = <T,>(item: T): T => {
    const refuge = item as unknown as Partial<Location> | null | undefined;
    if (refuge?.id !== refugeId || !refuge.images_metadata?.some(isGone)) return item;
    return { ...item, images_metadata: refuge.images_metadata.filter(kept) };
  };
  const update = <T,>(item: T): T => {
    const nested = (item as unknown as { refuge?: unknown } | null | undefined)?.refuge;
    return nested && typeof nested === 'object' ? { ...item, refuge: without(nested) } : without(item);
  };
  queryClient.setQueriesData({ predicate: (query) => query.queryKey[0] === 'refuges' || isSavedList(query) }, (data: unknown) => (Array.isArray(data) ? data.map(update) : update(data)));
  queryClient.setQueryData<Experience[]>(queryKeys.refugeExperiences(refugeId), (experiences) =>
    experiences?.map((item) => ({ ...item, images_metadata: item.images_metadata?.filter(kept) })));
  queryClient.setQueryData<ImageMetadata[]>(queryKeys.refugeMedia(refugeId), (media) => media?.filter(kept));
}

export function invalidateMediaQueries(
  queryClient: QueryClient,
  { refugeId, uid, keepExperiences = false }: { refugeId?: string; uid?: string; keepExperiences?: boolean }
) {
  if (refugeId) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.refuge(refugeId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.refugeMedia(refugeId) });
    if (!keepExperiences) void queryClient.invalidateQueries({ queryKey: queryKeys.refugeExperiences(refugeId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.refugesList() });
    void queryClient.invalidateQueries({ predicate: isSavedList });
  }
  void queryClient.invalidateQueries({ queryKey: uid ? queryKeys.user(uid) : ['users', 'detail'] });
}
