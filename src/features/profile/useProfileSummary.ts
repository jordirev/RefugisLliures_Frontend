import { useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useMyProposals } from '../../hooks/useProposalsQuery';
import { useRenovations } from '../../hooks/useRenovationsQuery';
import { useUser, useVisitedRefugesWithDates } from '../../hooks/useUsersQuery';

/** Façana del perfil: qui soc, què he fet i què tinc pendent. */
export function useProfileSummary() {
  const { firebaseUser, backendUser, favouriteRefugeIds, visitedRefugeIds } = useAuth();
  const uid = firebaseUser?.uid;
  const { data: proposals } = useMyProposals(undefined, !!uid);
  const { data: renovations } = useRenovations();
  // El de la sessió és del moment d'entrar; aquest es torna a demanar quan es publica o s'elimina alguna cosa
  const { data: fresh } = useUser(uid);
  const counts = fresh ?? backendUser;
  const { data: visited } = useVisitedRefugesWithDates(uid);
  const count = (status: string) => (proposals ?? []).filter((item) => item.status === status).length;
  const lastRefuges = useMemo(
    () => (visited ?? []).filter(({ refuge }) => visitedRefugeIds.includes(refuge.id)).sort((a, b) => (b.visited_on ?? '').localeCompare(a.visited_on ?? '')).slice(0, 2).map((item) => item.refuge),
    [visited, visitedRefugeIds],
  );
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
    organising: (renovations ?? []).filter((item) => item.creator_uid === uid).length,
    proposals: { pending: count('pending'), rejected: count('rejected') },
    lastRefuges,
  };
}
