/**
 * React Query hooks for Users API
 * 
 * SECURITY NOTE: User data cached here should NOT contain:
 * - Passwords (never returned by API)
 * - Authentication tokens (managed by Firebase/AuthContext)
 * - Sensitive personal information beyond basic profile data
 * 
 * Only public profile data (username, avatar, etc.) is cached.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import type { UserUpdateData } from '../services/UsersService';
import { Location } from '../models';

/**
 * Hook to fetch a user by UID
 * Only caches public profile data (username, avatar, etc.)
 */
export function useUser(uid: string | undefined) {
  return useQuery({
    queryKey: uid ? queryKeys.user(uid) : ['users', 'detail', 'undefined'],
    queryFn: async () => {
      if (!uid) throw new Error('User UID is required');
      return await userRepository.getById(uid);
    },
    enabled: !!uid,
    // Uses default staleTime from queryClient (10 minutes)
  });
}

/**
 * Hook to fetch favourite refuges for a user
 * `wanted`: false mentre la llista no es veu, i no es demana
 * staleTime set to 9 minutes (URLs expire after 10 minutes)
 * Always refetches on mount if data is stale to ensure fresh presigned URLs
 */
export function useFavouriteRefuges(uid: string | undefined, wanted = true) {
  return useQuery({
    queryKey: uid ? queryKeys.favouriteRefuges(uid) : ['users', 'undefined', 'favouriteRefuges'],
    queryFn: async () => {
      if (!uid) throw new Error('User UID is required');
      return await userRepository.listFavourites(uid);
    },
    enabled: !!uid && wanted,
    staleTime: 9 * 60 * 1000, // 9 minutes - invalidate before URLs expire (10 min)
    refetchOnMount: 'always', // Always refetch to get fresh presigned URLs
  });
}

/** Desa un refugi. La llista de desats el rep quan el servidor respon; els ids que pinten els cors són a `AuthContext`. */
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

/** Treu un refugi dels desats: desapareix de la llista a l'instant i hi torna si el servidor falla. */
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
    // La llista es pot haver tornat a demanar mentrestant
    onSuccess: (_removed, { uid, refugeId }) => void drop(uid, refugeId),
    onError: (_error, { uid }, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.favouriteRefuges(uid), context.previous);
    },
  });
}

/** Refugis visitats amb el dia de la visita, si el servidor el té. S'invalida amb la llista de visitats. Si `wanted` és false, no es demana. */
export function useVisitedRefugesWithDates(uid: string | undefined, wanted = true) {
  return useQuery({
    queryKey: [...queryKeys.visitedRefuges(uid ?? 'undefined'), 'dates'],
    queryFn: () => userRepository.listVisitedWithDates(uid!),
    enabled: !!uid && wanted,
    staleTime: 9 * 60 * 1000,
    refetchOnMount: 'always',
  });
}

/** Marca un refugi com a visitat el dia `visitedOn`. Si ja ho era, el servidor es queda la data més recent. */
export function useAddVisitedRefuge() {
  return useMutation({
    mutationFn: ({ uid, refugeId, visitedOn }: { uid: string; refugeId: string; visitedOn?: string }) =>
      userRepository.addVisited(uid, refugeId, visitedOn),
  });
}

/**
 * Hook to update current user profile
 */
export function useUpdateUserProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, data }: { uid: string; data: UserUpdateData }) => userRepository.update(uid, data),
    onSuccess: (data) => {
      // Invalidate every cached user (detail, batches of participants...) so the new data shows everywhere
      if (data?.uid) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.users });
      }
    },
  });
}

/** Treu la foto de perfil. */
export function useDeleteAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uid: string) => userRepository.deleteAvatar(uid),
    onSuccess: (_result, uid) => queryClient.invalidateQueries({ queryKey: queryKeys.user(uid) }),
  });
}
