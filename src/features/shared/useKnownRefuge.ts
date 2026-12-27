import { useAuth } from '../../contexts/AuthContext';
import { useRefuge, useRefuges } from '../../hooks/useRefugesQuery';

export function useKnownRefuge(id: string | undefined, { summary = false } = {}) {
  const { isAuthenticated } = useAuth();
  const list = useRefuges(isAuthenticated);
  const known = id ? list.data?.find((item) => item.id === id) : undefined;
  const skip = summary && (!!known || list.isLoading);
  const query = useRefuge(skip ? undefined : id);
  const refuge = query.data ?? known ?? null;
  return { refuge, isError: query.isError && !refuge, retry: query.refetch };
}
