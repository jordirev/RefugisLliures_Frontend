import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryClient as appQueries, queryKeys } from '../config/queryClient';
import { useAuth } from '../contexts/AuthContext';
import type { NotificationKind, NotificationSettings } from '../models';
import { pushRepository, sessionRepository } from '../repositories';

const quiet = () => undefined;

async function registerThisDevice() {
  const uid = sessionRepository.currentUser()?.uid;
  if (uid) await pushRepository.register(uid);
}

/** Demana permís quan ja se sap per a què serveix: després d'apuntar-se a una cosa o d'enviar-la. */
export function offerNotifications(): void {
  void (async () => {
    if (await pushRepository.ask()) await registerThisDevice();
  })().catch(quiet);
}

const STALE: Record<NotificationKind, readonly string[]> = {
  renovation_changes: queryKeys.renovations,
  renovation_on_visit: queryKeys.renovations,
  renovation_joined: queryKeys.renovations,
  renovation_finished: queryKeys.renovations,
  doubt_answers: ['doubts'],
  proposals: queryKeys.proposals,
  moderation: queryKeys.users,
};
/** El que diu l'avís ja no és el que hi ha desat. */
export const refreshAfter = (kind: NotificationKind) => { void appQueries.invalidateQueries({ queryKey: STALE[kind] }); };

/** Manté el mòbil registrat mentre hi ha sessió i permís. */
export function usePushRegistration(uid: string | undefined) {
  useEffect(() => {
    if (!uid || !pushRepository.isSupported) return undefined;
    const register = async () => {
      if ((await pushRepository.permission()) === 'granted') await pushRepository.register(uid);
    };
    const tryRegister = () => { register().catch(quiet); };
    tryRegister();
    const stopTokens = pushRepository.onTokenChange(uid, quiet);
    const stopReceived = pushRepository.onReceived(refreshAfter);
    const active = AppState.addEventListener('change', (state) => { if (state === 'active') tryRegister(); });
    return () => { stopTokens(); stopReceived(); active.remove(); };
  }, [uid]);
}

const permissionKey = ['pushPermission'];

export function usePushPermission() {
  const queryClient = useQueryClient();
  const { data: permission } = useQuery({ queryKey: permissionKey, queryFn: () => pushRepository.permission(), staleTime: 0 });
  useEffect(() => {
    // Es pot haver canviat als ajustos del telèfon
    const active = AppState.addEventListener('change', (state) => { if (state === 'active') void queryClient.invalidateQueries({ queryKey: permissionKey }); });
    return () => active.remove();
  }, [queryClient]);
  const ask = async () => {
    if (await pushRepository.ask()) registerThisDevice().catch(quiet);
    await queryClient.invalidateQueries({ queryKey: permissionKey });
  };
  return { permission, ask };
}

export function useNotificationSettings() {
  const uid = useAuth().firebaseUser?.uid;
  return useQuery({
    queryKey: queryKeys.notificationSettings(uid ?? ''),
    queryFn: () => pushRepository.getSettings(uid!),
    enabled: !!uid,
  });
}

export function useUpdateNotificationSettings() {
  const uid = useAuth().firebaseUser?.uid ?? '';
  const queryClient = useQueryClient();
  const queryKey = queryKeys.notificationSettings(uid);
  return useMutation({
    mutationFn: (changes: Partial<NotificationSettings>) => pushRepository.updateSettings(uid, changes),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<NotificationSettings>(queryKey, (current) => (current ? { ...current, ...changes } : current));
    },
    onError: (_error, changes) => {
      const back = Object.fromEntries(Object.entries(changes).map(([kind, on]) => [kind, !on]));
      queryClient.setQueryData<NotificationSettings>(queryKey, (current) => (current ? { ...current, ...back } : current));
    },
  });
}
