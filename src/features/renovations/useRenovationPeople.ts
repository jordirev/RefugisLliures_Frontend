import { useCallback } from 'react';
import type { Renovation } from '../../models';
import { useHiddenIds } from '../shared/useUndoableRemoval';
import { peopleOf } from './renovationView';

export const placeIn = (renovationId: string, uid: string) => `${renovationId}:${uid}`;

export function useRenovationPeople() {
  const hidden = useHiddenIds();
  return useCallback((item: Renovation) => peopleOf(item).filter((uid) => !hidden.has(placeIn(item.id, uid))), [hidden]);
}
