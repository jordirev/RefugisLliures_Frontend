import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateDoubtRequest, CreateAnswerRequest } from '../services/DoubtsService';
import { doubtRepository } from '../repositories';
import { Doubt, Answer } from '../models';
import { offerNotifications } from './usePush';

export const doubtsKey = (refugeId: string) => ['doubts', 'refuge', refugeId] as const;

export function useDoubts(refugeId: string | undefined) {
  return useQuery({
    queryKey: refugeId ? doubtsKey(refugeId) : ['doubts', 'refuge', 'undefined'],
    queryFn: async () => {
      if (!refugeId) throw new Error('Refuge ID is required');
      return await doubtRepository.listByRefuge(refugeId);
    },
    enabled: !!refugeId,
  });
}

export function useCreateDoubt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: CreateDoubtRequest) => {
      return await doubtRepository.create(request);
    },
    onSuccess: (newDoubt, variables) => {
      const refugeId = variables.refuge_id;
      const queryKey = doubtsKey(refugeId);
      
      queryClient.setQueryData<Doubt[]>(queryKey, (oldData) => {
        if (!oldData) return [newDoubt];
        return [newDoubt, ...oldData];
      });
      offerNotifications();
    },
  });
}

export function useDeleteDoubt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ doubtId, refugeId }: { doubtId: string; refugeId: string }) => {
      await doubtRepository.remove(doubtId);
      return { doubtId, refugeId };
    },
    onSuccess: ({ doubtId, refugeId }) => {
      const queryKey = doubtsKey(refugeId);
      
      queryClient.setQueryData<Doubt[]>(queryKey, (oldData) => {
        if (!oldData) return [];
        return oldData.filter(doubt => doubt.id !== doubtId);
      });
    },
  });
}

export function useCreateAnswer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ doubtId, refugeId, request }: { 
      doubtId: string; 
      refugeId: string; 
      request: CreateAnswerRequest 
    }) => {
      const answer = await doubtRepository.answer(doubtId, request.message);
      return { answer, doubtId, refugeId };
    },
    onSuccess: ({ answer, doubtId, refugeId }) => {
      const queryKey = doubtsKey(refugeId);
      
      queryClient.setQueryData<Doubt[]>(queryKey, (oldData) => {
        if (!oldData) return [];
        
        return oldData.map(doubt => {
          if (doubt.id === doubtId) {
            return {
              ...doubt,
              answers_count: doubt.answers_count + 1,
              answers: [...(doubt.answers || []), answer],
            };
          }
          return doubt;
        });
      });
    },
  });
}

export function collectAnswerSubtreeIds(answers: Answer[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const answer of answers) {
      if (!ids.has(answer.id) && answer.parent_answer_id && ids.has(answer.parent_answer_id)) {
        ids.add(answer.id);
        grew = true;
      }
    }
  }
  return ids;
}

export function useDeleteAnswer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      doubtId, 
      answerId, 
      refugeId 
    }: { 
      doubtId: string; 
      answerId: string; 
      refugeId: string 
    }) => {
      await doubtRepository.removeAnswer(doubtId, answerId);
      return { doubtId, answerId, refugeId };
    },
    onSuccess: ({ doubtId, answerId, refugeId }) => {
      const queryKey = doubtsKey(refugeId);
      
      queryClient.setQueryData<Doubt[]>(queryKey, (oldData) => {
        if (!oldData) return oldData;
        
        return oldData.map(doubt => {
          if (doubt.id === doubtId) {
            const removed = collectAnswerSubtreeIds(doubt.answers || [], answerId);
            const filteredAnswers = (doubt.answers || []).filter(answer => !removed.has(answer.id));
            return {
              ...doubt,
              answers_count: filteredAnswers.length,
              answers: filteredAnswers,
            };
          }
          return doubt;
        });
      });

      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
