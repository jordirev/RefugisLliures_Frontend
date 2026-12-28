import { useQuery, useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { proposalRepository, sessionRepository } from '../repositories';
import { ALREADY_REVIEWED_CODE, PROPOSAL_NOT_FOUND_CODE } from '../repositories/errorCodes';
import { queryKeys } from '../config/queryClient';
import { RefugeProposalStatus, Location, ProposalChanges, RefugeProposal } from '../models';
import { offerNotifications } from './usePush';

function statusOf(queryKey: QueryKey): string | undefined {
  return (queryKey[2] as { status?: string } | undefined)?.status;
}

function patchLists(client: QueryClient, change: (list: RefugeProposal[], status?: string) => RefugeProposal[]) {
  const before = client.getQueriesData<RefugeProposal[]>({ queryKey: queryKeys.proposals }).filter(([, list]) => Array.isArray(list));
  before.forEach(([key, list]) => client.setQueryData(key, change(list!, statusOf(key))));
  return () => before.forEach(([key, list]) => client.setQueryData(key, list));
}

function useReview<V extends { proposalId: string }>(
  status: 'approved' | 'rejected',
  send: (variables: V) => Promise<unknown>,
  extra: (variables: V) => Partial<RefugeProposal> = () => ({}),
  afterwards?: (client: QueryClient, variables: V) => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: send,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.proposals });
      const reviewed: Partial<RefugeProposal> = {
        status,
        reviewer_uid: sessionRepository.currentUser()?.uid || null,
        reviewed_at: new Date().toISOString(),
        ...extra(variables),
      };
      const undo = patchLists(queryClient, (list, listStatus) => {
        if (listStatus === 'pending') return list.filter((item) => item.id !== variables.proposalId);
        if (listStatus === undefined) return list.map((item) => (item.id === variables.proposalId ? { ...item, ...reviewed } : item));
        return list;
      });
      return { undo };
    },
    onError: (error: any, _variables, context) => {
      context?.undo();
      if (error?.code === PROPOSAL_NOT_FOUND_CODE) void queryClient.invalidateQueries({ queryKey: queryKeys.proposals });
    },
    onSuccess: async (_result, variables) => {
      await queryClient.refetchQueries({ queryKey: queryKeys.proposals, type: 'active' });
      afterwards?.(queryClient, variables);
    },
  });
}

function useWithdraw(send: (proposalId: string) => Promise<void>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: async (_result, proposalId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.proposals });
      patchLists(queryClient, (list) => list.filter((item) => item.id !== proposalId));
      void queryClient.invalidateQueries({ queryKey: queryKeys.proposals });
    },
    onError: (error: any) => {
      if (error?.code === ALREADY_REVIEWED_CODE) void queryClient.invalidateQueries({ queryKey: queryKeys.proposals });
    },
  });
}

export const useCancelProposal = () => useWithdraw((proposalId) => proposalRepository.cancel(proposalId));
export const useRemoveProposal = () => useWithdraw((proposalId) => proposalRepository.remove(proposalId));

function usePropose<V>(send: (variables: V) => Promise<RefugeProposal>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: async (proposal) => {
      patchLists(queryClient, (list, status) => (status === proposal.status || status === undefined ? [proposal, ...list] : list));
      await queryClient.invalidateQueries({ queryKey: queryKeys.proposals, refetchType: 'none' });
      offerNotifications();
    },
  });
}

export function useProposals(status?: RefugeProposalStatus, enabled = true) {
  return useQuery({ queryKey: queryKeys.proposalsList({ status }), queryFn: () => proposalRepository.listAll(status), enabled });
}

export function useMyProposals(enabled = true) {
  return useQuery({ queryKey: queryKeys.myProposals(), queryFn: () => proposalRepository.listMine(), enabled });
}

export function useApproveProposal() {
  return useReview<{ proposalId: string; proposalType?: 'create' | 'update' | 'delete'; refugeId?: string }>(
    'approved',
    ({ proposalId }) => proposalRepository.approve(proposalId),
    undefined,
    (client, { proposalType, refugeId }) => {
      const isDeletion = proposalType === 'delete' && !!refugeId;
      if (proposalType === 'create' || proposalType === 'update' || isDeletion) void client.invalidateQueries({ queryKey: queryKeys.refuges });
      if (isDeletion) void client.invalidateQueries({ queryKey: queryKeys.refugeRenovations(refugeId) });
      void client.invalidateQueries({ queryKey: queryKeys.users });
    },
  );
}

export function useRejectProposal() {
  return useReview<{ proposalId: string; reason?: string }>(
    'rejected',
    ({ proposalId, reason }) => proposalRepository.reject(proposalId, reason),
    ({ reason }) => ({ rejection_reason: reason || null }),
  );
}

export function useCreateRefugeProposal() {
  return usePropose(({ payload, comment, completeMissing }: { payload: Location; comment?: string; completeMissing?: boolean }) =>
    proposalRepository.proposeCreate(payload, comment, completeMissing));
}

export function useConfirmProposal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ proposalId, changes }: { proposalId: string; changes: ProposalChanges }) => proposalRepository.confirm(proposalId, changes),
    onSuccess: (proposal) => {
      patchLists(queryClient, (list) => list.map((item) => (item.id === proposal.id ? proposal : item)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.proposals }),
  });
}

export function useUpdateRefugeProposal() {
  return usePropose(({ refugeId, payload, comment }: { refugeId: string; payload: Partial<Location>; comment?: string }) =>
    proposalRepository.proposeUpdate(refugeId, payload, comment));
}

export function useDeleteRefugeProposal() {
  return usePropose(({ refugeId, comment }: { refugeId: string; comment?: string }) => proposalRepository.proposeDelete(refugeId, comment));
}
