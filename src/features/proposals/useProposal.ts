import { useAuth } from '../../contexts/AuthContext';
import { useAdminState } from '../../hooks/useIsAdmin';
import type { RefugePlace, RefugeProposal } from '../../models';
import { useApproveProposal, useConfirmProposal, useMyProposals, useProposals, useRejectProposal } from '../../hooks/useProposalsQuery';

export function useProposal(id: string, review = false) {
  const admin = useAdminState();
  const isAdmin = admin === true;
  const { firebaseUser } = useAuth();
  const mine = useMyProposals(!review);
  const all = useProposals(undefined, isAdmin);
  const everyone = isAdmin ? all.data : undefined;
  const proposal = mine.data?.find((item) => item.id === id) ?? everyone?.find((item) => item.id === id) ?? null;
  const { mutateAsync: approve } = useApproveProposal();
  const { mutateAsync: reject } = useRejectProposal();
  const { mutateAsync: confirm } = useConfirmProposal();
  const author = proposal?.creator_uid === 'unknown' ? undefined : proposal?.creator_uid;
  const approvedBefore = author ? everyone?.filter((item) => item.creator_uid === author && item.status === 'approved' && item.id !== id).length ?? 0 : 0;
  const isMine = proposal?.creator_uid === firebaseUser?.uid;
  return {
    proposal,
    approvedBefore,
    uid: firebaseUser?.uid,
    canConfirm: isMine && !review && proposal?.status === 'to_check',
    canReview: isAdmin && review && proposal?.status === 'pending',
    isLoading: admin === undefined || mine.isLoading || all.isLoading,
    approve: (shown: RefugeProposal) => approve({ proposalId: shown.id, proposalType: shown.action, refugeId: shown.refuge_id ?? undefined }),
    confirm: (proposalId: string, place: RefugePlace) => confirm({ proposalId, place }),
    reject: (proposalId: string, reason: string) => reject({ proposalId, reason }),
  };
}
