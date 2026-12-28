import { useCallback, useMemo } from 'react';
import useFavourite from '../../hooks/useFavourite';
import { useAuth } from '../../contexts/AuthContext';
import { useAddFavouriteRefuge, useAddVisitedRefuge, useRemoveVisitedRefuge } from '../../hooks/useUsersQuery';
import { capabilities } from '../../repositories';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { Location } from '../../models';
import { sendOrQueue } from './sendOrQueue';
import { useHiddenIds, useUndoableRemoval } from './useUndoableRemoval';

export function useSavedRefuge(refugeId: string) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const deliver = useCallback((on: boolean, send: () => Promise<unknown>) => sendOrQueue({ kind: 'favourite', refugeId, on }, send), [refugeId]);
  const { isFavourite, toggleFavourite } = useFavourite(refugeId, deliver);
  const { firebaseUser, backendUser, refreshUserData } = useAuth();
  const noProfile = !!firebaseUser && !backendUser;
  const toggle = useCallback(() => {
    toggleFavourite()
      .then(() => (noProfile ? refreshUserData() : undefined))
      .catch(() => show(t('ds.submitFailed'), undefined, 'warning'));
  }, [noProfile, refreshUserData, show, t, toggleFavourite]);
  return { saved: isFavourite, toggle };
}

export function useRestoreSaved() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { firebaseUser, setFavouriteRefugeIds } = useAuth();
  const { mutateAsync: add } = useAddFavouriteRefuge();
  const uid = firebaseUser?.uid;
  return useCallback((refugeId: string) => {
    if (!uid) return;
    setFavouriteRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
    sendOrQueue({ kind: 'favourite', refugeId, on: true }, () => add({ uid, refugeId })).catch(() => {
      setFavouriteRefugeIds((ids) => ids.filter((id) => id !== refugeId));
      show(t('ds.submitFailed'), undefined, 'warning');
    });
  }, [add, setFavouriteRefugeIds, show, t, uid]);
}

const unmarkId = (refugeId: string) => `visited:${refugeId}`;

export function useVisitedIds(): readonly string[] {
  const { visitedRefugeIds } = useAuth();
  const hidden = useHiddenIds();
  return useMemo(() => visitedRefugeIds.filter((id) => !hidden.has(unmarkId(id))), [hidden, visitedRefugeIds]);
}

export function useUnmarkVisited() {
  const { t } = useTranslation();
  const { firebaseUser, setVisitedRefugeIds } = useAuth();
  const { mutateAsync } = useRemoveVisitedRefuge();
  const { remove } = useUndoableRemoval();
  const uid = firebaseUser?.uid;
  return useCallback(({ id: refugeId, name }: Pick<Location, 'id' | 'name'>) => {
    if (!uid) return;
    remove(unmarkId(refugeId), t('saved.unvisited', { name }), async () => {
      await sendOrQueue({ kind: 'visited', refugeId, date: null }, () => mutateAsync({ uid, refugeId }));
      setVisitedRefugeIds((ids) => ids.filter((id) => id !== refugeId));
    });
  }, [mutateAsync, remove, setVisitedRefugeIds, t, uid]);
}

export function useVisitedRefuge(refugeId: string) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { firebaseUser, setVisitedRefugeIds } = useAuth();
  const isVisited = useVisitedIds().includes(refugeId);
  const { restore } = useUndoableRemoval();
  const { mutateAsync: add } = useAddVisitedRefuge();
  const uid = firebaseUser?.uid;
  const mark = useCallback((date: string) => {
    if (isVisited && !capabilities.visitDates) return;
    restore(unmarkId(refugeId));
    const insert = () => setVisitedRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
    sendOrQueue({ kind: 'visited', refugeId, date }, async () => { if (uid) await add({ uid, refugeId, visitedOn: date }); })
      .then(insert, () => show(t('ds.submitFailed'), undefined, 'warning'));
  }, [add, isVisited, refugeId, restore, setVisitedRefugeIds, show, t, uid]);
  return { visited: isVisited, mark };
}
