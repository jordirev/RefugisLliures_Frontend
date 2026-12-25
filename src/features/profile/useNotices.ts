import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { useModerationNotices } from '../../hooks/useMediaModerationQuery';
import type { ModerationNotice } from '../../models';
import { seenNoticesKey } from '../shared/accountData';
import { useUnsent } from '../shared/useUnsent';

const NONE: ModerationNotice[] = [];

/** Avisos de moderació. El servidor no sap quins s'han llegit: es recorda al telèfon. */
export function useNotices() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const queryClient = useQueryClient();
  const { data: notices = NONE, isLoading } = useModerationNotices(uid);
  const storageKey = seenNoticesKey(uid);
  const { data: seen } = useQuery({
    queryKey: ['users', uid, 'seenNotices'],
    queryFn: async () => JSON.parse((await AsyncStorage.getItem(storageKey)) ?? '[]') as string[],
    enabled: !!uid,
    staleTime: Infinity,
  });
  const markSeen = useCallback(() => {
    if (!uid || !notices.length) return;
    const ids = notices.map((notice) => notice.id);
    queryClient.setQueryData(['users', uid, 'seenNotices'], ids);
    AsyncStorage.setItem(storageKey, JSON.stringify(ids)).catch(() => undefined);
  }, [notices, queryClient, storageKey, uid]);
  const unseen = seen ? notices.filter((notice) => !seen.includes(notice.id)).length : 0;
  return { notices, unseen, isLoading, markSeen };
}

/** Punt vermell de la pestanya de perfil: hi ha un avís per llegir o una cosa que no s'ha pogut enviar. */
export function useProfileAlerts() {
  const { unseen } = useNotices();
  const items = useUnsent();
  return { hasAlerts: unseen > 0 || items.some((item) => item.failed) };
}
