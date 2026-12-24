import { useCallback } from 'react';
import useFavourite from '../../hooks/useFavourite';
import { useAuth } from '../../contexts/AuthContext';
import { useAddFavouriteRefuge, useAddVisitedRefuge } from '../../hooks/useUsersQuery';
import { capabilities } from '../../repositories';
import useVisited from '../../hooks/useVisited';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { enqueue } from './outbox';

/** Desar un refugi. El canvi es veu a l'instant i, si el servidor falla, torna enrere i ho diu. */
export function useSavedRefuge(refugeId: string) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { isFavourite, toggleFavourite } = useFavourite(refugeId);
  const toggle = useCallback(() => {
    toggleFavourite().catch(() => show(t('ds.submitFailed'), undefined, 'warning'));
  }, [show, t, toggleFavourite]);
  return { saved: isFavourite, toggle };
}

/**
 * Tornar a desar el que s'acaba de treure. Va a la pantalla i no a la targeta, que ja no hi és quan es toca «Desfer».
 */
export function useRestoreSaved() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { firebaseUser, setFavouriteRefugeIds } = useAuth();
  const { mutateAsync: add } = useAddFavouriteRefuge();
  const uid = firebaseUser?.uid;
  return useCallback((refugeId: string) => {
    if (!uid) return;
    setFavouriteRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
    add({ uid, refugeId }).catch(() => {
      setFavouriteRefugeIds((ids) => ids.filter((id) => id !== refugeId));
      show(t('ds.submitFailed'), undefined, 'warning');
    });
  }, [add, setFavouriteRefugeIds, show, t, uid]);
}

/** Marcar un refugi com a visitat el dia `date`. Amb `later` (sense cobertura) es desa i s'envia després. */
export function useVisitedRefuge(refugeId: string) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { firebaseUser, setVisitedRefugeIds } = useAuth();
  const { isVisited } = useVisited(refugeId);
  const { mutateAsync: add } = useAddVisitedRefuge();
  const uid = firebaseUser?.uid;
  const mark = useCallback((date: string, later = false) => {
    // Sense dates al servidor, tornar a marcar un refugi ja visitat no canvia res
    if (isVisited && !capabilities.visitDates) return;
    const insert = () => setVisitedRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
    if (later) {
      insert();
      enqueue({ kind: 'visited', refugeId, date }).catch(() => undefined);
    } else if (uid) {
      add({ uid, refugeId, visitedOn: date }).then(insert, () => show(t('ds.submitFailed'), undefined, 'warning'));
    }
  }, [add, isVisited, refugeId, setVisitedRefugeIds, show, t, uid]);
  return { visited: isVisited, mark };
}
