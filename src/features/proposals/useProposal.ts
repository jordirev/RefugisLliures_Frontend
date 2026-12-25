import { useAuth } from '../../contexts/AuthContext';
import { useAdminState } from '../../hooks/useIsAdmin';
import type { RefugeProposal } from '../../models';
import { useApproveProposal, useMyProposals, useProposals, useRejectProposal } from '../../hooks/useProposalsQuery';

/** Una proposta. El servidor només dona llistes: es busca a la meva i, si administro, a la de tothom. */
export function useProposal(id: string, review = false) {
  const admin = useAdminState();
  const isAdmin = admin === true;
  const { firebaseUser } = useAuth();
  const mine = useMyProposals(undefined, !review);
  const all = useProposals(undefined, undefined, isAdmin);
  // Sense ser admin no es mira ni la còpia desada
  const everyone = isAdmin ? all.data : undefined;
  const proposal = mine.data?.find((item) => item.id === id) ?? everyone?.find((item) => item.id === id) ?? null;
  const { mutateAsync: approve } = useApproveProposal();
  const { mutateAsync: reject } = useRejectProposal();
  // Els comptes esborrats comparteixen aquest uid: les seves propostes no són d'una sola persona
  const author = proposal?.creator_uid === 'unknown' ? undefined : proposal?.creator_uid;
  const approvedBefore = author ? everyone?.filter((item) => item.creator_uid === author && item.status === 'approved' && item.id !== id).length ?? 0 : 0;
  return {
    proposal,
    approvedBefore,
    isMine: proposal?.creator_uid === firebaseUser?.uid,
    canReview: isAdmin && review && proposal?.status === 'pending',
    isLoading: admin === undefined || mine.isLoading || all.isLoading,
    // S'envia l'id de la proposta que s'està veient, no el de la ruta
    approve: (shown: RefugeProposal) => approve({ proposalId: shown.id, proposalType: shown.action, refugeId: shown.refuge_id ?? undefined }),
    reject: (proposalId: string, reason: string) => reject({ proposalId, reason }),
  };
}
