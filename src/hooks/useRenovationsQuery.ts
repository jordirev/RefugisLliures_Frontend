/**
 * React Query hooks for Renovations API
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateRenovationRequest, UpdateRenovationRequest } from '../services/RenovationService';
import { renovationRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import { Renovation } from '../models';
import { offerNotifications } from './usePush';

/**
 * Hook to fetch all active renovations
 */
export function useRenovations() {
  return useQuery({
    queryKey: ['renovations', 'list'],
    queryFn: async () => {
      return await renovationRepository.list();
    },
  });
}

/**
 * Hook to fetch a single renovation by ID
 */
export function useRenovation(id: string | undefined) {
  return useQuery({
    queryKey: id ? ['renovations', 'detail', id] : ['renovations', 'detail', 'undefined'],
    queryFn: async () => {
      if (!id) throw new Error('Renovation ID is required');
      const renovation = await renovationRepository.getById(id);
      if (!renovation) throw new Error('Renovation not found');
      return renovation;
    },
    enabled: !!id,
  });
}

/**
 * Hook to fetch renovations by refuge ID
 */
export function useRefugeRenovations(refugeId: string | undefined) {
  return useQuery({
    queryKey: refugeId ? ['renovations', 'refuge', refugeId] : ['renovations', 'refuge', 'undefined'],
    queryFn: async () => {
      if (!refugeId) throw new Error('Refuge ID is required');
      return await renovationRepository.listByRefuge(refugeId);
    },
    enabled: !!refugeId,
  });
}

/**
 * Hook to create a renovation
 */
export function useCreateRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (renovation: CreateRenovationRequest) => {
      return await renovationRepository.create(renovation);
    },
    onSuccess: (data) => {
      // Invalidate renovations queries
      void queryClient.invalidateQueries({ queryKey: ['renovations'] });
      if (data.refuge_id) {
        void queryClient.invalidateQueries({ queryKey: ['renovations', 'refuge', data.refuge_id] });
      }

      // Invalidar dades del user (num_renovated_refuges)
      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
      offerNotifications();
    },
  });
}

/**
 * Hook to update a renovation
 */
export function useUpdateRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: UpdateRenovationRequest }) => {
      return await renovationRepository.update(id, updates);
    },
    onSuccess: (data) => {
      // Invalidate specific renovation and lists
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'detail', data.id] });
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'list'] });
      if (data.refuge_id) {
        void queryClient.invalidateQueries({ queryKey: ['renovations', 'refuge', data.refuge_id] });
      }
    },
  });
}

/**
 * Hook to delete a renovation
 */
export function useDeleteRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, refugeId }: { id: string; refugeId?: string }) => {
      await renovationRepository.remove(id);
      return { id, refugeId };
    },
    onSuccess: ({ id, refugeId }) => {
      // Invalidar les llistes de renovations, però NO el detall de la que s'acaba d'esborrar: la pantalla
      // encara el té muntat i el refetch donaria 404 (error i reintents abans de tornar enrere)
      void queryClient.invalidateQueries({
        queryKey: ['renovations'],
        predicate: (query) => !(query.queryKey[1] === 'detail' && query.queryKey[2] === id),
      });

      // Si la renovació tenia fotos associades al refugi, invalidar el refugi i les llistes
      if (refugeId) {
        void queryClient.invalidateQueries({ queryKey: ['refuges', 'detail', refugeId] });
        void queryClient.invalidateQueries({ queryKey: ['refugeMedia', refugeId] });
        void queryClient.invalidateQueries({ queryKey: ['refuges', 'list'] });
      }

      // Invalidar dades del user (num_renovated_refuges)
      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
    },
  });
}

/**
 * Hook to join a renovation
 */
export function useJoinRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await renovationRepository.join(id);
    },
    onSuccess: (data) => {
      // Invalidate specific renovation and lists
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'detail', data.id] });
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'list'] });
      if (data.refuge_id) {
        void queryClient.invalidateQueries({ queryKey: ['renovations', 'refuge', data.refuge_id] });
      }
      offerNotifications();
    },
  });
}

/**
 * Hook to leave a renovation (remove participant)
 */
export function useLeaveRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ renovationId, participantUid }: { renovationId: string; participantUid: string }) => {
      return await renovationRepository.removeParticipant(renovationId, participantUid);
    },
    onSuccess: (data) => {
      // Invalidate specific renovation and lists
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'detail', data.id] });
      void queryClient.invalidateQueries({ queryKey: ['renovations', 'list'] });
      if (data.refuge_id) {
        void queryClient.invalidateQueries({ queryKey: ['renovations', 'refuge', data.refuge_id] });
      }
    },
  });
}
