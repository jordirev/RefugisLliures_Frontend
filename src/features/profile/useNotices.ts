import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { useModerationNotices } from '../../hooks/useMediaModerationQuery';
import type { ModerationNotice } from '../../models';
import { seenNoticesKey } from '../shared/accountData';
import { useUnsent } from '../shared/useUnsent';

const NONE: ModerationNotice[] = [];

export function useNotices() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const queryClient = useQueryClient();
  const { data, isLoading } = useModerationNotices(uid);
  const notices = data ?? NONE;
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
  return { notices, unseen, isLoading, isKnown: !!data, markSeen };
}

export function useProfileAlerts() {
  const { unseen } = useNotices();
  const items = useUnsent();
  return { hasAlerts: unseen > 0 || items.some((item) => item.failed) };
}
