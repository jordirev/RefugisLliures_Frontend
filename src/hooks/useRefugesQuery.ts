/**
 * React Query hooks for Refuges API
 */

import { useQuery } from '@tanstack/react-query';
import { refugeRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';

/** Tots els refugis, amb el que cal per pintar-los i filtrar-los. */
export function useRefuges(enabled = true) {
  return useQuery({ enabled, queryKey: queryKeys.refugesList(), queryFn: () => refugeRepository.list() });
}

/**
 * Hook to fetch a single refuge by ID
 */
export function useRefuge(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.refuge(id) : ['refuges', 'detail', 'undefined'],
    queryFn: async () => {
      if (!id) throw new Error('Refuge ID is required');
      return await refugeRepository.getById(id);
    },
    enabled: !!id,
  });
}
