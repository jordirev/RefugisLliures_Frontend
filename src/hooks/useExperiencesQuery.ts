/**
 * React Query hooks for Experiences API
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateExperienceRequest,
  UpdateExperienceRequest,
} from '../services/ExperienceService';
import { experienceRepository } from '../repositories';
import { Experience } from '../models';
import { queryKeys } from '../config/queryClient';
import { invalidateMediaQueries } from './mediaInvalidation';

/**
 * Hook per obtenir totes les experiències d'un refugi
 */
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

/**
 * Hook per crear una nova experiència.
 * Afegeix l'experiència a la cache. Les fotos van a part, quan l'experiència ja existeix (`useSendExperience`).
 */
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
      // Afegir la nova experiència a la llista existent
      const refugeId = variables.refuge_id;
      const queryKey = queryKeys.refugeExperiences(refugeId);
      
      queryClient.setQueryData<Experience[]>(queryKey, (oldData) => {
        if (!oldData) return [data.experience];
        // Afegir al principi ja que les experiències estan ordenades per modified_at descendent
        return [data.experience, ...oldData];
      });

      // Invalidar dades del user (num_shared_experiences)
      void queryClient.invalidateQueries({ queryKey: ['users', 'detail'] });
    },
  });
}

/**
 * Hook per actualitzar una experiència.
 * PATCH (JSON) del comentari i la valoració. Les fotos noves van a part (`useSendMedia`).
 */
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
      // Sempre es fa el PATCH: porta el comentari i la valoració (condition)
      const { experience, message } = await experienceRepository.update(experienceId, {
        comment: request.comment,
        condition: request.condition,
        visited_on: request.visited_on,
      });
      return { experience, message, experienceId, refugeId };
    },
    onSuccess: (data) => {
      if (data.experience) {
        // Actualitzar l'experiència a la llista existent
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

/**
 * Hook per eliminar una experiència
 * Elimina l'experiència de la cache en lloc d'invalidar tota la llista
 */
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
      // Eliminar l'experiència de la llista existent
      const queryKey = queryKeys.refugeExperiences(refugeId);
      
      queryClient.setQueryData<Experience[]>(queryKey, (oldData) => {
        if (!oldData) return [];
        return oldData.filter(exp => exp.id !== experienceId);
      });

      // Invalidar el refugi (les fotos de l'experiència també hi són,
      // i a les llistes) i l'usuari (num_shared_experiences, uploaded_photos_keys)
      invalidateMediaQueries(queryClient, { refugeId, keepExperiences: true });
    },
  });
}
