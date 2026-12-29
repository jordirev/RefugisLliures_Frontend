import NetInfo from '@react-native-community/netinfo';
import { QueryClient } from '@tanstack/react-query';
import { mustWait } from '../services/apiErrors';
import { rejectedSession } from '../services/rejectedSession';

let isConnected = true;
NetInfo.addEventListener((state) => { isConnected = state.isConnected !== false; });

export const canAskAgain = (error: unknown) => isConnected && !rejectedSession.any() && !mustWait(error);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 9 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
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

export const queryKeys = {
  downloads: () => ['downloads'] as const,
  refuges: ['refuges'] as const,
  refugesList: (filters?: Record<string, any>) => 
    filters ? ['refuges', 'list', filters] : ['refuges', 'list'] as const,
  refuge: (id: string) => ['refuges', 'detail', id] as const,
  
  users: ['users'] as const,
  user: (uid: string) => ['users', 'detail', uid] as const,
  favouriteRefuges: (uid: string) => ['users', uid, 'favouriteRefuges'] as const,
  notificationSettings: (uid: string) => ['users', uid, 'notificationSettings'] as const,
  visitedRefuges: (uid: string) => ['users', uid, 'visitedRefuges'] as const,
  
  renovations: ['renovations'] as const,
  renovationsList: () => ['renovations', 'list'] as const,
  finishedRenovations: () => ['renovations', 'finished'] as const,
  renovation: (id: string) => ['renovations', 'detail', id] as const,
  refugeRenovations: (refugeId: string) => ['renovations', 'refuge', refugeId] as const,
  
  proposals: ['proposals'] as const,
  proposalsList: (filters?: { status?: string; refugeId?: string }) => 
    filters ? ['proposals', 'list', filters] : ['proposals', 'list'] as const,
  myProposals: (status?: string) => 
    status ? ['proposals', 'my', status] : ['proposals', 'my'] as const,
  cancelledEdits: (proposalId: string) => ['cancelledEdits', proposalId] as const,

  refugeMedia: (refugeId: string) => ['refugeMedia', refugeId] as const,
  refugeExperiences: (refugeId: string) => ['experiences', 'refuge', refugeId] as const,

  avalanches: ['avalanches'] as const,

  mediaReports: (status?: string) =>
    status ? ['mediaReports', status] : ['mediaReports'] as const,
  textReports: (status?: string) =>
    status ? ['textReports', status] : ['textReports'] as const,
  moderationNotices: (uid: string) => ['users', uid, 'moderationNotices'] as const,
} as const;
