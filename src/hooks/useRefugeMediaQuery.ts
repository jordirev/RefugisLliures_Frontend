import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mediaRepository } from '../repositories';
import { ImageMetadata } from '../models';
import { queryKeys } from '../config/queryClient';
import { dropMediaFromRefuges, invalidateMediaQueries } from './mediaInvalidation';

export function useRefugeMedia(refugeId: string | undefined) {
  return useQuery({
    queryKey: refugeId ? queryKeys.refugeMedia(refugeId) : ['refugeMedia', 'undefined'],
    queryFn: async () => {
      if (!refugeId) throw new Error('Refuge ID is required');
      return await mediaRepository.listByRefuge(refugeId);
    },
    enabled: !!refugeId,
  });
}

export function useDeleteRefugeMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      refugeId,
      mediaKey,
      experienceId,
      creatorUid,
    }: {
      refugeId: string;
      mediaKey: string;
      experienceId?: string | null;
      creatorUid?: string | null;
    }) => {
      await mediaRepository.remove(refugeId, mediaKey);
      return { refugeId, mediaKey, experienceId, creatorUid };
    },
    onSuccess: ({ refugeId, mediaKey, creatorUid }) => {
      queryClient.setQueryData<ImageMetadata[]>(queryKeys.refugeMedia(refugeId), (oldData) => {
        if (!oldData) return [];
        return oldData.filter((media) => media.key !== mediaKey);
      });

      dropMediaFromRefuges(queryClient, refugeId, mediaKey);
      invalidateMediaQueries(queryClient, { refugeId, uid: creatorUid || undefined });
    },
  });
}
