import { useAuth } from '../../contexts/AuthContext';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useApproveProposal, useMyProposals, useProposals, useRejectProposal } from '../../hooks/useProposalsQuery';

/** Una proposta. El servidor només dona llistes: es busca a la meva i, si administro, a la de tothom. */
export function useProposal(id: string, review = false) {
  const isAdmin = useIsAdmin();
  const { firebaseUser } = useAuth();
  const mine = useMyProposals(undefined, !review);
  const everyone = useProposals(undefined, undefined, isAdmin);
  const proposal = mine.data?.find((item) => item.id === id) ?? everyone.data?.find((item) => item.id === id) ?? null;
  const { mutateAsync: approve } = useApproveProposal();
  const { mutateAsync: reject } = useRejectProposal();
  const approvedBefore = everyone.data?.filter((item) => item.creator_uid === proposal?.creator_uid && item.status === 'approved' && item.id !== id).length ?? 0;
  return {
    proposal,
    approvedBefore,
    isMine: proposal?.creator_uid === firebaseUser?.uid,
    canReview: isAdmin && review && proposal?.status === 'pending',
    isLoading: mine.isLoading || everyone.isLoading,
    approve: () => approve({ proposalId: id, proposalType: proposal?.action, refugeId: proposal?.refuge_id ?? undefined }),
    reject: (reason: string) => reject({ proposalId: id, reason }),
  };
}
