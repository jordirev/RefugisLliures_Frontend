import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { useMyProposals } from '../../hooks/useProposalsQuery';
import { useRenovations } from '../../hooks/useRenovationsQuery';
import { useUser, useVisitedRefugesWithDates } from '../../hooks/useUsersQuery';
import { keepExtras, readExtras } from '../../services/profileCopy';

export function useProfileSummary() {
  const { firebaseUser, backendUser, favouriteRefugeIds, visitedRefugeIds } = useAuth();
  const uid = firebaseUser?.uid;
  const { data: proposals } = useMyProposals(!!uid);
  const { data: renovations } = useRenovations();
  const { data: fresh } = useUser(uid);
  const { data: copy } = useQuery({ queryKey: ['users', uid, 'profileCopy'], queryFn: () => readExtras(uid!), enabled: !!uid, staleTime: Infinity, networkMode: 'always' });
  const counts = fresh ?? copy?.counts ?? backendUser;
  const { data: visited } = useVisitedRefugesWithDates(uid);
  const waiting = useMemo(() => {
    const count = (status: string) => (proposals ?? []).filter((item) => item.status === status).length;
    return proposals ? { pending: count('pending'), rejected: count('rejected') } : undefined;
  }, [proposals]);
  const recent = useMemo(
    () => visited?.filter(({ refuge }) => visitedRefugeIds.includes(refuge.id)).sort((a, b) => (b.visited_on ?? '').localeCompare(a.visited_on ?? '')).slice(0, 2).map((item) => item.refuge),
    [visited, visitedRefugeIds],
  );
  const isKnown = !!backendUser && !!fresh && !!visited && !!proposals && !!renovations;
  const hasGivenNothing = !visitedRefugeIds.length && !proposals?.length && !fresh?.num_renovated_refuges && !fresh?.num_shared_experiences && !fresh?.uploaded_photos_keys?.length;
  useEffect(() => {
    if (!uid || !fresh || !waiting || !recent) return;
    const { num_renovated_refuges, num_shared_experiences, uploaded_photos_keys } = fresh;
    void keepExtras(uid, { counts: { num_renovated_refuges, num_shared_experiences, uploaded_photos_keys }, proposals: waiting, lastRefuges: recent });
  }, [fresh, recent, uid, waiting]);
  return {
    uid,
    user: backendUser,
    email: firebaseUser?.email ?? '',
    stats: {
      saved: favouriteRefugeIds.length,
      visited: visitedRefugeIds.length,
      reforms: counts?.num_renovated_refuges ?? 0,
      experiences: counts?.num_shared_experiences ?? 0,
      photos: counts?.uploaded_photos_keys?.length ?? 0,
    },
    isNew: isKnown && hasGivenNothing,
    hasReform: !!uid && (renovations ?? []).some((item) => item.creator_uid === uid || item.participants_uids?.includes(uid)),
    organising: (renovations ?? []).filter((item) => item.creator_uid === uid).length,
    proposals: waiting ?? copy?.proposals,
    lastRefuges: recent ?? copy?.lastRefuges ?? [],
  };
}
