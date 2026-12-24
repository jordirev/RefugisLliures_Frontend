/**
 * React Query hooks de moderació: denúncies de fotos i de textos, i avisos
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { moderationRepository } from '../repositories';
import { queryKeys } from '../config/queryClient';
import type { MediaReportAction, MediaReportReason, TextReportKind } from '../models';
import { invalidateMediaQueries } from './mediaInvalidation';

/**
 * Denunciar un mitjà
 */
export function useReportMedia() {
  return useMutation({
    mutationFn: async (variables: {
      refugeId: string;
      mediaKey: string;
      reason: MediaReportReason;
      details?: string;
    }) => {
      await moderationRepository.reportMedia(variables);
      return variables;
    },
  });
}

/**
 * Denúncies per a admins (pendents o resoltes)
 */
export function useMediaReports(status: 'pending' | 'resolved', enabled = true) {
  return useQuery({
    queryKey: queryKeys.mediaReports(status),
    queryFn: async () => {
      return await moderationRepository.listReports(status);
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/** Denúncies de textos per a admins. */
export function useTextReports(status: 'pending' | 'resolved', enabled = true) {
  return useQuery({
    queryKey: queryKeys.textReports(status),
    queryFn: () => moderationRepository.listTextReports(status),
    enabled,
    staleTime: 60 * 1000,
  });
}

/** Resoldre totes les denúncies d'un text. Retirar una experiència també n'esborra les fotos. */
export function useResolveTextReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { reportId: string; action: MediaReportAction; statement: string; contentType: TextReportKind; refugeId?: string; creatorUid?: string | null }) => {
      await moderationRepository.resolveTextReport(variables.reportId, variables.action, variables.statement);
      return variables;
    },
    onSuccess: ({ action, contentType, refugeId, creatorUid }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.textReports() });
      if (action === 'dismiss') return;
      if (contentType === 'experience') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.mediaReports() });
        invalidateMediaQueries(queryClient, { refugeId, uid: creatorUid || undefined });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['doubts'] });
      }
    },
  });
}

/**
 * Resoldre una denúncia (dismiss | remove | remove_and_strike)
 */
export function useResolveMediaReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: {
      reportId: string;
      action: MediaReportAction;
      statement: string;
      refugeId?: string;
      creatorUid?: string | null;
    }) => {
      await moderationRepository.resolveReport(variables.reportId, variables.action, variables.statement);
      return variables;
    },
    onSuccess: (variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.mediaReports() });
      if (variables.action !== 'dismiss') {
        invalidateMediaQueries(queryClient, {
          refugeId: variables.refugeId,
          uid: variables.creatorUid || undefined,
        });
      }
    },
  });
}

/**
 * Avisos de moderació de l'usuari (perfil)
 */
export function useModerationNotices(uid: string | undefined) {
  return useQuery({
    queryKey: uid ? queryKeys.moderationNotices(uid) : ['users', 'undefined', 'moderationNotices'],
    queryFn: async () => {
      if (!uid) return [];
      return await moderationRepository.listNotices(uid);
    },
    enabled: !!uid,
    retry: 0,
  });
}

/** Denunciar qualsevol cosa publicada. Les fotos i els textos van a llocs diferents del servidor. */
export function useReportContent() {
  return useMutation({
    mutationFn: ({ target, id, refugeId, reason, details }: { target: 'media' | TextReportKind; id: string; refugeId: string; reason: MediaReportReason; details?: string }) =>
      target === 'media' ? moderationRepository.reportMedia({ refugeId, mediaKey: id, reason, details }) : moderationRepository.reportText({ kind: target, id, reason, details }),
  });
}
