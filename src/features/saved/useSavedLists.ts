import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { canAskAgain, queryKeys } from '../../config/queryClient';
import { useAuth } from '../../contexts/AuthContext';
import { useUserVisits } from '../../hooks/useRefugeVisitsQuery';
import { useFavouriteRefuges, useVisitedRefugesWithDates } from '../../hooks/useUsersQuery';
import type { Location, VisitedRefuge } from '../../models';
import { toISODate } from '../../utils/dates';
import { useDownloads } from '../shared/useDownloads';
import { usePatience } from '../shared/usePatience';

export type SavedList = 'favourites' | 'visited' | 'downloaded';
export interface VisitedYear { year: string | null; items: VisitedRefuge[] }

interface ListQuery { isLoading: boolean; isPending: boolean; isFetching: boolean; isError: boolean; data?: unknown }
/** Encara no se sap què hi ha: no s'ha demanat, ha fallat, o el que es recorda és buit i la sessió diu que no ho és. */
const isUnknown = (query: ListQuery, wanted: boolean, ids: readonly string[], shown: number) =>
  query.isLoading || (query.isPending && !wanted) || (query.isError && !query.data && shown === 0) || (query.isFetching && shown === 0 && ids.length > 0);

/**
 * Preferits i visitats. Només es demana la llista que es veu; en tornar-hi, es fa servir el que ja hi havia.
 * Els ids del context manen: així un cor tocat es nota abans que el servidor respongui.
 */
export function useSavedLists(list: SavedList) {
  const client = useQueryClient();
  const { firebaseUser, backendUser, favouriteRefugeIds, visitedRefugeIds, refreshUserData } = useAuth();
  const uid = firebaseUser?.uid;
  // Sense el perfil no se sap quins refugis són seus: la llista semblaria buida
  const noProfile = !!uid && !backendUser;
  const favourites = useFavouriteRefuges(uid, list === 'favourites');
  const visited = useVisitedRefugesWithDates(uid, list === 'visited');
  const { data: visits } = useUserVisits(uid, list === 'favourites');

  const { data: copies } = useDownloads();
  // Sense connexió, la llista del servidor pot faltar o no tenir el que s'acaba de desar: els baixats ja són al telèfon.
  // Les baixades són del telèfon i no de ningú: qui diu de quin compte són preferits o visitats són els ids de la sessió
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
    // El dia de la visita només el sap el servidor
    const downloaded = (copies ?? []).filter(({ refuge: { id } }) => visitedRefugeIds.includes(id) && !listed.some((item) => item.refuge.id === id));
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

  const unknown = {
    favourites: noProfile || isUnknown(favourites, list === 'favourites', favouriteRefugeIds, favouriteList.length),
    visited: noProfile || isUnknown(visited, list === 'visited', visitedRefugeIds, visitedList.length),
    downloaded: false,
  };
  const query = list === 'visited' ? visited : favourites;
  const { failed, again } = usePatience(unknown[list], (fresh) => {
    if (noProfile) void refreshUserData();
    if (query.data !== undefined) return;
    if (fresh) void client.cancelQueries({ queryKey: reloadKeys[0] }).then(() => { void query.refetch(); });
    else if (query.isError && !query.isFetching && canAskAgain(query.error)) void query.refetch();
  });

  return {
    favourites: { ...favourites, items: favouriteList, isUnknown: unknown.favourites },
    visited: { ...visited, count: visitedList.length, years, highest, isUnknown: unknown.visited },
    nextVisit,
    /** La llista que es veu no arriba, i com tornar-la a demanar. */
    failed,
    again,
    /** El que es torna a demanar en estirar avall. */
    reloadKeys,
  };
}
