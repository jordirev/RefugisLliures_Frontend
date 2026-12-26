import type { Location } from '../../models';
import { coverOf } from './refugeView';
import { useHiddenIds } from './useUndoableRemoval';

/** La foto de portada d'un refugi, sense les que s'acaben d'eliminar. */
export const useCover = (refuge: Pick<Location, 'images_metadata' | 'type'>) => coverOf(refuge, useHiddenIds());
