import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import type { UserUpdateData } from '../services/UsersService';
import { Location, type VisitedRefuge } from '../models';

export function useUser(uid: string | undefined) {
  return useQuery({
    queryKey: uid ? queryKeys.user(uid) : ['users', 'detail', 'undefined'],
    queryFn: async () => {
      if (!uid) throw new Error('User UID is required');
      return await userRepository.getById(uid);
    },
    enabled: !!uid,
  });
}

export function useFavouriteRefuges(uid: string | undefined, wanted = true) {
  return useQuery({
    queryKey: uid ? queryKeys.favouriteRefuges(uid) : ['users', 'undefined', 'favouriteRefuges'],
    queryFn: async () => {
      if (!uid) throw new Error('User UID is required');
      return await userRepository.listFavourites(uid);
    },
    enabled: !!uid && wanted,
    staleTime: 9 * 60 * 1000,
    refetchOnMount: 'always',
  });
}

export function useAddFavouriteRefuge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, refugeId }: { uid: string; refugeId: string }) => userRepository.addFavourite(uid, refugeId),
    onMutate: ({ uid }) => queryClient.cancelQueries({ queryKey: queryKeys.favouriteRefuges(uid) }),
    onSuccess: (added, { uid }) => {
      if (!added) return;
      queryClient.setQueryData<Location[]>(queryKeys.favouriteRefuges(uid), (list = []) =>
        (list.some((refuge) => String(refuge.id) === String(added.id)) ? list : [added, ...list]));
    },
  });
}

export function useRemoveFavouriteRefuge() {
  const queryClient = useQueryClient();
  const drop = (uid: string, refugeId: string) =>
    queryClient.setQueryData<Location[]>(queryKeys.favouriteRefuges(uid), (list) => list?.filter((refuge) => String(refuge.id) !== refugeId));

  return useMutation({
    mutationFn: ({ uid, refugeId }: { uid: string; refugeId: string }) => userRepository.removeFavourite(uid, refugeId),
    onMutate: async ({ uid, refugeId }) => {
      const key = queryKeys.favouriteRefuges(uid);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Location[]>(key);
      drop(uid, refugeId);
      return { previous };
    },
    onSuccess: (_removed, { uid, refugeId }) => void drop(uid, refugeId),
    onError: (_error, { uid }, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.favouriteRefuges(uid), context.previous);
    },
  });
}

const visitedKey = (uid: string) => [...queryKeys.visitedRefuges(uid), 'dates'];

export function useVisitedRefugesWithDates(uid: string | undefined, wanted = true) {
  return useQuery({
    queryKey: visitedKey(uid ?? 'undefined'),
    queryFn: () => userRepository.listVisitedWithDates(uid!),
    enabled: !!uid && wanted,
    staleTime: 9 * 60 * 1000,
    refetchOnMount: 'always',
  });
}

export function useAddVisitedRefuge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, refugeId, visitedOn }: { uid: string; refugeId: string; visitedOn?: string }) =>
      userRepository.addVisited(uid, refugeId, visitedOn),
    onSuccess: (_added, { uid }) => void queryClient.invalidateQueries({ queryKey: queryKeys.visitedRefuges(uid) }),
  });
}

export function useRemoveVisitedRefuge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ uid, refugeId }: { uid: string; refugeId: string }) => userRepository.removeVisited(uid, refugeId),
    onSuccess: (_removed, { uid, refugeId }) => {
      queryClient.setQueryData<VisitedRefuge[]>(visitedKey(uid), (list) => list?.filter(({ refuge }) => refuge.id !== refugeId));
    },
  });
}

export function useUpdateUserProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, data }: { uid: string; data: UserUpdateData }) => userRepository.update(uid, data),
    onSuccess: (data) => {
      if (data?.uid) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.users });
      }
    },
  });
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uid: string) => userRepository.deleteAvatar(uid),
    onSuccess: (_result, uid) => queryClient.invalidateQueries({ queryKey: queryKeys.user(uid) }),
  });
}
