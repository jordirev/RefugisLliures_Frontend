import { useEffect, useMemo } from 'react';
import { queryKeys } from '../../config/queryClient';
import { useAuth } from '../../contexts/AuthContext';
import { useUserVisits } from '../../hooks/useRefugeVisitsQuery';
import { useFavouriteRefuges, useVisitedRefugesWithDates } from '../../hooks/useUsersQuery';
import type { Location, VisitedRefuge } from '../../models';
import { keepList } from '../../services/profileCopy';
import { toISODate } from '../../utils/dates';
import { useDownloads } from '../shared/useDownloads';

export type SavedList = 'favourites' | 'visited' | 'downloaded';
export interface VisitedYear { year: string | null; items: VisitedRefuge[] }

interface ListQuery { isLoading: boolean; isPending: boolean; isFetching: boolean }
/** Encara no se sap què hi ha: o bé no s'ha demanat, o bé el que es recorda és buit i la sessió diu que no ho és. */
const isUnknown = (query: ListQuery, wanted: boolean, ids: readonly string[], shown: number) =>
  query.isLoading || (query.isPending && !wanted) || (query.isFetching && shown === 0 && ids.length > 0);

/** Té al dia, al telèfon, les llistes de preferits i visitats, encara que no s'obri mai Desats amb connexió. */
export function KeepSavedLists() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data: favourites } = useFavouriteRefuges(uid);
  const { data: visited } = useVisitedRefugesWithDates(uid);
  useEffect(() => { if (uid && favourites) void keepList('favourites', uid, favourites); }, [favourites, uid]);
  useEffect(() => { if (uid && visited) void keepList('visited', uid, visited); }, [uid, visited]);
  return null;
}

/**
 * Preferits i visitats. Només es demana la llista que es veu; en tornar-hi, es fa servir el que ja hi havia.
 * Els ids del context manen: així un cor tocat es nota abans que el servidor respongui.
 */
export function useSavedLists(list: SavedList) {
  const { firebaseUser, favouriteRefugeIds, visitedRefugeIds } = useAuth();
  const uid = firebaseUser?.uid;
  const favourites = useFavouriteRefuges(uid, list === 'favourites');
  const visited = useVisitedRefugesWithDates(uid, list === 'visited');
  const { data: visits } = useUserVisits(uid, list === 'favourites');

  const { data: copies } = useDownloads();
  // Sense connexió, la llista del servidor pot faltar o no tenir el que s'acaba de desar: els baixats ja són al telèfon
  const favouriteList = useMemo(() => {
    const listed = (favourites.data ?? []).filter((item) => favouriteRefugeIds.includes(item.id));
    const downloaded = (copies ?? []).map((copy) => copy.refuge).filter(({ id }) => favouriteRefugeIds.includes(id) && !listed.some((item) => item.id === id));
    return [...downloaded, ...listed];
  }, [copies, favouriteRefugeIds, favourites.data]);
  const nextVisit = useMemo(() => {
    const today = toISODate(new Date());
    const dates = new Map<string, string>();
    for (const { refuge_id: id, date } of visits ?? []) {
      const day = date.slice(0, 10);
      if (day >= today && (!dates.has(id) || day < dates.get(id)!)) dates.set(id, day);
    }
    return dates;
  }, [visits]);
  const visitedList = useMemo(() => {
    const listed = (visited.data ?? []).filter(({ refuge }) => visitedRefugeIds.includes(refuge.id));
    // Marcat com a visitat sense connexió: si és baixat, ja se'n sap tot menys el dia
    const downloaded = visited.data ? (copies ?? []).filter(({ refuge: { id } }) => visitedRefugeIds.includes(id) && !listed.some((item) => item.refuge.id === id)) : [];
    return [...listed, ...downloaded.map(({ refuge }) => ({ refuge, visited_on: null }))].sort((a, b) => (b.visited_on ?? '').localeCompare(a.visited_on ?? ''));
  }, [copies, visited.data, visitedRefugeIds]);
  const years = useMemo(() => {
    const groups: VisitedYear[] = [];
    for (const item of visitedList) {
      const year = item.visited_on?.slice(0, 4) ?? null;
      if (groups.at(-1)?.year !== year || !groups.length) groups.push({ year, items: [] });
      groups.at(-1)!.items.push(item);
    }
    return groups;
  }, [visitedList]);
  const highest = visitedList.reduce<number | null>((max, { refuge }: { refuge: Location }) => (typeof refuge.altitude === 'number' && refuge.altitude > (max ?? 0) ? refuge.altitude : max), null);

  const reloadKeys = {
    favourites: [queryKeys.favouriteRefuges(uid ?? ''), ['refugeVisits', 'user']],
    visited: [queryKeys.visitedRefuges(uid ?? '')],
    downloaded: [['downloads']],
  }[list];

  return {
    favourites: { ...favourites, items: favouriteList, isUnknown: isUnknown(favourites, list === 'favourites', favouriteRefugeIds, favouriteList.length) },
    visited: { ...visited, count: visitedList.length, years, highest, isUnknown: isUnknown(visited, list === 'visited', visitedRefugeIds, visitedList.length) },
    nextVisit,
    /** El que es torna a demanar en estirar avall. */
    reloadKeys,
  };
}
