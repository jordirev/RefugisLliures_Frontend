/**
 * React Query hooks for Proposals API
 */

import { useQuery, useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { proposalRepository, sessionRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import { RefugeProposalStatus, Location, RefugeProposal } from '../models';

/** De quin estat és una llista de propostes, segons la seva clau (`queryKeys.proposalsList`). Sense estat, hi són totes. */
function statusOf(queryKey: QueryKey): string | undefined {
  return (queryKey[2] as { status?: string } | undefined)?.status;
}

/** Canvia totes les llistes de propostes de la cache. Retorna com deixar-les tal com eren. */
function patchLists(client: QueryClient, change: (list: RefugeProposal[], status?: string) => RefugeProposal[]) {
  const before = client.getQueriesData<RefugeProposal[]>({ queryKey: queryKeys.proposals }).filter(([, list]) => Array.isArray(list));
  before.forEach(([key, list]) => client.setQueryData(key, change(list!, statusOf(key))));
  return () => before.forEach(([key, list]) => client.setQueryData(key, list));
}

/** Aprovar o rebutjar: la proposta canvia d'estat a l'instant i, si el servidor falla, torna a com estava. */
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
      // Cancel·lar qualsevol refetch per evitar sobreescriptures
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
    onError: (_error, _variables, context) => context?.undo(),
    onSuccess: async (_result, variables) => {
      // Primer, que les llistes de propostes tinguin el que diu el servidor
      await queryClient.refetchQueries({ queryKey: queryKeys.proposals, type: 'active' });
      afterwards?.(queryClient, variables);
    },
  });
}

/** Enviar una proposta: s'afegeix a les llistes on toca i es tornen a demanar a la propera lectura. */
function usePropose<V>(send: (variables: V) => Promise<RefugeProposal>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: async (proposal) => {
      // Una proposta nova sempre és pendent
      patchLists(queryClient, (list, status) => (status === 'pending' || status === undefined ? [proposal, ...list] : list));
      await queryClient.invalidateQueries({ queryKey: queryKeys.proposals, refetchType: 'none' });
    },
  });
}

/** Totes les propostes (només admins) */
export function useProposals(status?: RefugeProposalStatus, enabled = true) {
  return useQuery({ queryKey: queryKeys.proposalsList({ status }), queryFn: () => proposalRepository.listAll(status), enabled });
}

/** Les propostes de l'usuari */
export function useMyProposals(enabled = true) {
  return useQuery({ queryKey: queryKeys.myProposals(), queryFn: () => proposalRepository.listMine(), enabled });
}

/** Aprova una proposta: canvia el catàleg, i amb ell les llistes de refugis i d'usuaris. */
export function useApproveProposal() {
  return useReview<{ proposalId: string; proposalType?: 'create' | 'update' | 'delete'; refugeId?: string }>(
    'approved',
    ({ proposalId }) => proposalRepository.approve(proposalId),
    undefined,
    (client, { proposalType, refugeId }) => {
      const isDeletion = proposalType === 'delete' && !!refugeId;
      if (proposalType === 'create' || proposalType === 'update' || isDeletion) void client.invalidateQueries({ queryKey: queryKeys.refuges });
      if (isDeletion) void client.invalidateQueries({ queryKey: queryKeys.refugeRenovations(refugeId) });
      // El refugi pot ser als desats o als visitats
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
  return usePropose(({ payload, comment }: { payload: Location; comment?: string }) => proposalRepository.proposeCreate(payload, comment));
}

export function useUpdateRefugeProposal() {
  return usePropose(({ refugeId, payload, comment }: { refugeId: string; payload: Partial<Location>; comment?: string }) =>
    proposalRepository.proposeUpdate(refugeId, payload, comment));
}

export function useDeleteRefugeProposal() {
  return usePropose(({ refugeId, comment }: { refugeId: string; comment?: string }) => proposalRepository.proposeDelete(refugeId, comment));
}
