import { useMemo } from 'react';
import { useRenovations } from '../../hooks/useRenovationsQuery';
import { useHiddenIds } from './useUndoableRemoval';

export const cancelledId = (renovationId: string) => `cancel:${renovationId}`;

export function useOpenRenovations() {
  const query = useRenovations();
  const hidden = useHiddenIds();
  const data = useMemo(() => query.data?.filter(({ id }) => !hidden.has(cancelledId(id))), [hidden, query.data]);
  return { ...query, data };
}
