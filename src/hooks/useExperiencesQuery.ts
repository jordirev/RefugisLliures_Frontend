import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateExperienceRequest,
  UpdateExperienceRequest,
} from '../services/ExperienceService';
import { experienceRepository } from '../repositories';
import { Experience } from '../models';
import { queryKeys } from '../config/queryClient';
import { dropMedia, invalidateMediaQueries } from './mediaInvalidation';

export function useExperiences(refugeId: string | undefined) {
  return useQuery({
    queryKey: refugeId ? queryKeys.refugeExperiences(refugeId) : ['experiences', 'refuge', 'undefined'],
    queryFn: async () => {
      if (!refugeId) throw new Error('Refuge ID is required');
      return await experienceRepository.listByRefuge(refugeId);
    },
    enabled: !!refugeId,
  });
}

export function useCreateExperience() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: CreateExperienceRequest) => {
      const { experience, message } = await experienceRepository.create({
        refuge_id: request.refuge_id,
        comment: request.comment,
        condition: request.condition,
        visited_on: request.visited_on,
      });
      return { experience, message, refuge_id: request.refuge_id };
    },
    onSuccess: (data, variables) => {
      const refugeId = variables.refuge_id;
      const queryKey = queryKeys.refugeExperiences(refugeId);
      
      queryClient.setQueryData<Experience[]>(queryKey, (oldData) => {
        if (!oldData) return [data.experience];
        return [data.experience, ...oldData];
      });

      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
    },
  });
}

export function useUpdateExperience() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      experienceId, 
      refugeId, 
      request 
    }: { 
      experienceId: string; 
      refugeId: string; 
      request: UpdateExperienceRequest 
    }) => {
      const { experience, message } = await experienceRepository.update(experienceId, {
        comment: request.comment,
        condition: request.condition,
        visited_on: request.visited_on,
      });
      return { experience, message, experienceId, refugeId };
    },
    onSuccess: (data) => {
      if (data.experience) {
        const queryKey = queryKeys.refugeExperiences(data.refugeId);
        
        queryClient.setQueryData<Experience[]>(queryKey, (oldData) => {
          if (!oldData) return [data.experience!];
          
          return oldData.map(exp => 
            exp.id === data.experienceId ? data.experience! : exp
          );
        });
      }
    },
  });
}

export function useDeleteExperience() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      experienceId, 
      refugeId 
    }: { 
      experienceId: string; 
      refugeId: string 
    }) => {
      await experienceRepository.remove(experienceId);
      return { experienceId, refugeId };
    },
    onSuccess: ({ experienceId, refugeId }) => {
      const queryKey = queryKeys.refugeExperiences(refugeId);
      
      queryClient.setQueryData<Experience[]>(queryKey, (oldData) => {
        if (!oldData) return [];
        return oldData.filter(exp => exp.id !== experienceId);
      });

      dropMedia(queryClient, refugeId, (media) => media.experience_id === experienceId);
      invalidateMediaQueries(queryClient, { refugeId, keepExperiences: true });
    },
  });
}
