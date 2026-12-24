import { useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useUserVisits } from '../../hooks/useRefugeVisitsQuery';
import { useFavouriteRefuges, useVisitedRefugesWithDates } from '../../hooks/useUsersQuery';
import type { Location, VisitedRefuge } from '../../models';
import { toISODate } from '../../utils/dates';

export interface VisitedYear { year: string | null; items: VisitedRefuge[] }

/** Preferits i visitats. Els ids del context manen: així un cor tocat es nota abans que el servidor respongui. */
export function useSavedLists() {
  const { firebaseUser, favouriteRefugeIds, visitedRefugeIds } = useAuth();
  const uid = firebaseUser?.uid;
  const favourites = useFavouriteRefuges(uid);
  const visited = useVisitedRefugesWithDates(uid);
  const { data: visits } = useUserVisits(uid);

  const favouriteList = useMemo(() => (favourites.data ?? []).filter((item) => favouriteRefugeIds.includes(item.id)), [favouriteRefugeIds, favourites.data]);
  const nextVisit = useMemo(() => {
    const today = toISODate(new Date());
    const dates = new Map<string, string>();
    for (const { refuge_id: id, date } of visits ?? []) {
      const day = date.slice(0, 10);
      if (day >= today && (!dates.has(id) || day < dates.get(id)!)) dates.set(id, day);
    }
    return dates;
  }, [visits]);
  const visitedList = useMemo(
    () => (visited.data ?? []).filter(({ refuge }) => visitedRefugeIds.includes(refuge.id)).sort((a, b) => (b.visited_on ?? '').localeCompare(a.visited_on ?? '')),
    [visited.data, visitedRefugeIds],
  );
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

  return { favourites: { ...favourites, items: favouriteList }, visited: { ...visited, count: visitedList.length, years, highest }, nextVisit };
}
