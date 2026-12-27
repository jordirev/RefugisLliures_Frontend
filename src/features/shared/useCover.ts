import type { Location } from '../../models';
import { coverOf } from './refugeView';
import { useHiddenIds } from './useUndoableRemoval';

export const useCover = (refuge: Pick<Location, 'images_metadata' | 'type'>) => coverOf(refuge, useHiddenIds());
