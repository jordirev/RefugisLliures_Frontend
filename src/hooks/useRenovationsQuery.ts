import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CreateRenovationRequest, UpdateRenovationRequest } from '../services/RenovationService';
import { renovationRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import { Renovation } from '../models';
import { offerNotifications } from './usePush';

function invalidateRenovation(queryClient: QueryClient, id: string) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.renovation(id) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.renovationsList() });
}

export function useRenovations() {
  return useQuery({
    queryKey: queryKeys.renovationsList(),
    queryFn: async () => {
      return await renovationRepository.list();
    },
  });
}

export function useFinishedRenovations() {
  return useQuery({ queryKey: queryKeys.finishedRenovations(), queryFn: () => renovationRepository.listFinished() });
}

export function useRenovation(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.renovation(id) : ['renovations', 'detail', 'undefined'],
    queryFn: async () => {
      if (!id) throw new Error('Renovation ID is required');
      const renovation = await renovationRepository.getById(id);
      if (!renovation) throw new Error('Renovation not found');
      return renovation;
    },
    enabled: !!id,
  });
}

export function useCreateRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (renovation: CreateRenovationRequest) => {
      return await renovationRepository.create(renovation);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.renovations });

      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
      offerNotifications();
    },
  });
}

export function useUpdateRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: UpdateRenovationRequest }) => {
      return await renovationRepository.update(id, updates);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: queryKeys.renovations }); },
  });
}

export function useFinishRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => renovationRepository.finish(id),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.renovation(data.id), data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.renovations });
    },
  });
}

export function useDeleteRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, refugeId }: { id: string; refugeId?: string }) => {
      await renovationRepository.remove(id);
      return { id, refugeId };
    },
    onSuccess: ({ id, refugeId }) => {
      queryClient.setQueryData<Renovation[]>(queryKeys.renovationsList(), (list) => list?.filter((item) => item.id !== id));
      void queryClient.invalidateQueries({
        queryKey: queryKeys.renovations,
        predicate: (query) => !(query.queryKey[1] === 'detail' && query.queryKey[2] === id),
      });

      if (refugeId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.refuge(refugeId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.refugeMedia(refugeId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.refugesList() });
      }

      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
    },
  });
}

export function useJoinRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await renovationRepository.join(id);
    },
    onSuccess: (data) => {
      invalidateRenovation(queryClient, data.id);
      offerNotifications();
    },
  });
}

export function useLeaveRenovation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ renovationId, participantUid }: { renovationId: string; participantUid: string }) => {
      return await renovationRepository.removeParticipant(renovationId, participantUid);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.renovation(data.id), data);
      queryClient.setQueryData<Renovation[]>(queryKeys.renovationsList(), (list) => list?.map((item) => (item.id === data.id ? data : item)));
    },
    onSettled: (_data, _error, { renovationId }) => invalidateRenovation(queryClient, renovationId),
  });
}
