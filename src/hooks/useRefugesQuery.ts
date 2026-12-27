import { useQuery } from '@tanstack/react-query';
import { refugeRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';

export function useRefuges(enabled = true) {
  return useQuery({ enabled, queryKey: queryKeys.refugesList(), queryFn: () => refugeRepository.list() });
}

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
