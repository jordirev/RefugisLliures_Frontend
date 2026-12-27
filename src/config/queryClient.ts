/**
 * React Query (TanStack Query) configuration
 * Handles API data caching, fetching, and synchronization
 */

import NetInfo from '@react-native-community/netinfo';
import { QueryClient } from '@tanstack/react-query';
import { mustWait } from '../services/apiErrors';
import { rejectedSession } from '../services/rejectedSession';

let isConnected = true;
NetInfo.addEventListener((state) => { isConnected = state.isConnected !== false; });

/** Sense connexió, o si el servidor rebutja la sessió o diu que cal esperar, repetir la petició no hi pot fer res. */
export const canAskAgain = (error: unknown) => isConnected && !rejectedSession.any() && !mustWait(error);

/**
 * Create and configure the QueryClient
 * - staleTime: Time before data is considered stale (10 minutes)
 * - gcTime: Time before inactive data is garbage collected (15 minutes)
 * - retry: Number of retry attempts on failed requests
 * - refetchOnWindowFocus: Don't refetch on window focus to avoid unnecessary requests
 * 
 * IMPORTANT: React Query should NEVER cache sensitive data like:
 * - Authentication tokens (handled by Firebase/AuthContext)
 * - Passwords (never returned by API)
 * - Private keys or secrets
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 9 * 60 * 1000, // 9 minutes -> les urls prefirmades de les fotos tenen una caducitat de 10 minuts
      gcTime: 15 * 60 * 1000, // 15 minutes (previously cacheTime)
      // Si diu que cal esperar, `apiClient` ja s'ha esperat el que calia
      retry: (failures, error) => failures < 2 && canAskAgain(error),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      // Al web, sense connexió es quedaria en pausa i una llista sense carregar semblaria buida. Al telèfon ja falla
      networkMode: 'always',
    },
    mutations: {
      retry: 0,
      // Sense connexió ha de fallar de seguida, no quedar-se en pausa: el que no s'envia va a la bústia de sortida
      networkMode: 'always',
    },
  },
});

/**
 * Query keys for different API endpoints
 * Used to identify and invalidate cached data
 */
export const queryKeys = {
  downloads: () => ['downloads'] as const,
  // Refuges
  refuges: ['refuges'] as const,
  refugesList: (filters?: Record<string, any>) => 
    filters ? ['refuges', 'list', filters] : ['refuges', 'list'] as const,
  refuge: (id: string) => ['refuges', 'detail', id] as const,
  
  // Users
  users: ['users'] as const,
  user: (uid: string) => ['users', 'detail', uid] as const,
  currentUser: ['users', 'current'] as const,
  favouriteRefuges: (uid: string) => ['users', uid, 'favouriteRefuges'] as const,
  notificationSettings: (uid: string) => ['users', uid, 'notificationSettings'] as const,
  visitedRefuges: (uid: string) => ['users', uid, 'visitedRefuges'] as const,
  
  // Renovations
  renovations: ['renovations'] as const,
  renovationsList: () => ['renovations', 'list'] as const,
  renovation: (id: string) => ['renovations', 'detail', id] as const,
  userRenovations: (uid: string) => ['renovations', 'user', uid] as const,
  refugeRenovations: (refugeId: string) => ['renovations', 'refuge', refugeId] as const,
  
  // Proposals
  proposals: ['proposals'] as const,
  proposalsList: (filters?: { status?: string; refugeId?: string }) => 
    filters ? ['proposals', 'list', filters] : ['proposals', 'list'] as const,
  myProposals: (status?: string) => 
    status ? ['proposals', 'my', status] : ['proposals', 'my'] as const,
  proposal: (id: string) => ['proposals', 'detail', id] as const,

  // Media (fotos i vídeos)
  refugeMedia: (refugeId: string) => ['refugeMedia', refugeId] as const,
  refugeExperiences: (refugeId: string) => ['experiences', 'refuge', refugeId] as const,

  // Butlletins d'allaus
  avalanches: ['avalanches'] as const,

  // Moderació
  mediaReports: (status?: string) =>
    status ? ['mediaReports', status] : ['mediaReports'] as const,
  textReports: (status?: string) =>
    status ? ['textReports', status] : ['textReports'] as const,
  moderationNotices: (uid: string) => ['users', uid, 'moderationNotices'] as const,
} as const;
