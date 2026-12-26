import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../config/queryClient';
import { avalancheRepository } from '../repositories';

/** El butlletí surt un cop al dia: no cal tornar-lo a demanar cada vegada que s'obre un refugi. */
const HALF_HOUR = 30 * 60 * 1000;

export function useAvalancheZones(enabled = true) {
  return useQuery({ queryKey: queryKeys.avalanches, queryFn: () => avalancheRepository.listZones(), staleTime: HALF_HOUR, gcTime: 2 * HALF_HOUR, enabled });
}
