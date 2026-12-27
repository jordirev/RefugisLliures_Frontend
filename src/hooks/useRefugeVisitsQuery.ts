import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { visitRepository } from '../repositories';
import type { 
  CreateRefugeVisitRequest, 
  UpdateRefugeVisitRequest
} from '../services/RefugeVisitService';
import { RefugeVisit } from '../models';
import { offerNotifications } from './usePush';

export function useRefugeVisits(refugeId: string | undefined) {
  return useQuery({
    queryKey: refugeId ? ['refugeVisits', 'refuge', refugeId] : ['refugeVisits', 'refuge', 'undefined'],
    queryFn: async () => {
      if (!refugeId) throw new Error('Refuge ID is required');
      return await visitRepository.listByRefuge(refugeId);
    },
    enabled: !!refugeId,
  });
}

export function useUserVisits(uid: string | undefined, wanted = true) {
  return useQuery({
    queryKey: uid ? ['refugeVisits', 'user', uid] : ['refugeVisits', 'user', 'undefined'],
    queryFn: async () => {
      if (!uid) throw new Error('User UID is required');
      return await visitRepository.listByUser(uid);
    },
    enabled: !!uid && wanted,
  });
}

function replaceStaleFetch(queryClient: QueryClient, queryKey: string[]) {
  if (queryClient.isFetching({ queryKey })) void queryClient.invalidateQueries({ queryKey });
}

export function useCreateRefugeVisit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      refugeId, 
      visitDate, 
      request 
    }: { 
      refugeId: string; 
      visitDate: string; 
      request: CreateRefugeVisitRequest 
    }) => {
      return await visitRepository.create(refugeId, visitDate, request.num_visitors);
    },
    onSuccess: (newVisit, variables) => {
      const queryKey = ['refugeVisits', 'refuge', variables.refugeId];
      
      queryClient.setQueryData<RefugeVisit[]>(queryKey, (oldData) => {
        if (!oldData) return [newVisit];
        
        const existingIndex = oldData.findIndex(v => v.date === newVisit.date);
        if (existingIndex >= 0) {
          const updatedData = [...oldData];
          updatedData[existingIndex] = newVisit;
          return updatedData;
        } else {
          return [...oldData, newVisit].sort((a, b) => a.date.localeCompare(b.date));
        }
      });
      replaceStaleFetch(queryClient, queryKey);
      
      void queryClient.invalidateQueries({ queryKey: ['refugeVisits', 'user'] });
      offerNotifications();
    },
  });
}

export function useUpdateRefugeVisit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      refugeId, 
      visitDate, 
      request 
    }: { 
      refugeId: string; 
      visitDate: string; 
      request: UpdateRefugeVisitRequest 
    }) => {
      return await visitRepository.update(refugeId, visitDate, request.num_visitors);
    },
    onSuccess: (updatedVisit, variables) => {
      const queryKey = ['refugeVisits', 'refuge', variables.refugeId];
      
      queryClient.setQueryData<RefugeVisit[]>(queryKey, (oldData) => {
        if (!oldData) return [updatedVisit];
        
        return oldData.map(v => v.date === updatedVisit.date ? updatedVisit : v);
      });
      replaceStaleFetch(queryClient, queryKey);
      
      void queryClient.invalidateQueries({ queryKey: ['refugeVisits', 'user'] });
    },
  });
}

export function useDeleteRefugeVisit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      refugeId, 
      visitDate 
    }: { 
      refugeId: string; 
      visitDate: string 
    }) => {
      return await visitRepository.remove(refugeId, visitDate);
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['refugeVisits', 'refuge', variables.refugeId] });
      
      void queryClient.invalidateQueries({ queryKey: ['refugeVisits', 'user'] });
    },
  });
}
