import { useCallback, useEffect, useRef } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { Location } from '../../models';
import { queryKeys } from '../../config/queryClient';
import { downloadRepository, type RefugeCopy } from '../../repositories';
import { inParallel } from '../../utils/inParallel';
import { useIsCutOff, useIsOffline } from './useConnectivity';
import { useUndoableRemoval } from './useUndoableRemoval';

const KEY = queryKeys.downloads();
const ALL = ['downloads-refresh'] as const;
const DAY_MS = 24 * 60 * 60 * 1000;
const NONE: readonly RefugeCopy[] = [];
const removalId = (id: string) => `download:${id}`;

export function useDownloads() {
  const query = useQuery({ queryKey: KEY, queryFn: () => downloadRepository.list(), enabled: downloadRepository.isAvailable, staleTime: Infinity, networkMode: 'always' });
  const { hidden, remove, restore } = useUndoableRemoval();
  const { t } = useTranslation();
  const client = useQueryClient();
  const removeCopy = useCallback((refuge: Pick<Location, 'id' | 'name'>) => {
    remove(removalId(refuge.id), t('downloads.removed', { name: refuge.name }), async () => {
      await downloadRepository.remove(refuge.id);
      client.setQueryData<RefugeCopy[]>(KEY, (copies) => copies?.filter((copy) => copy.refuge.id !== refuge.id));
    });
  }, [client, remove, t]);
  const copies = (query.data ?? NONE).filter((copy) => !hidden.has(removalId(copy.refuge.id)));
  return { ...query, isAvailable: downloadRepository.isAvailable, copies, limit: downloadRepository.limit, isFull: copies.filter((copy) => !copy.zoneId).length >= downloadRepository.limit, remove: removeCopy, isLeaving: (id: string) => hidden.has(removalId(id)), restore: (id: string) => restore(removalId(id)) };
}

export function useObstacle(offlineText: string): string | null {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  const reason = isOffline ? offlineText : 'state.errorText';
  return useIsCutOff() ? t(reason) : null;
}

export function useRefreshDownloads(copies: readonly RefugeCopy[]) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const client = useQueryClient();
  const obstacle = useObstacle('downloads.offlineRefresh');
  const isRefreshing = useIsMutating({ mutationKey: ALL }) > 0;
  const { mutate } = useMutation({
    mutationKey: ALL,
    mutationFn: async () => {
      let failed = 0;
      await inParallel(copies, async ({ refuge }) => { await downloadRepository.save(refuge.id).catch(() => { failed += 1; }); });
      await client.invalidateQueries({ queryKey: KEY });
      return failed;
    },
    onSuccess: (failed) => (failed ? show(t('downloads.someFailed', { count: failed }), undefined, 'warning') : show(t('downloads.allRefreshed'))),
  });
  const refresh = () => {
    if (isRefreshing) return;
    if (obstacle) show(obstacle, undefined, 'warning');
    else mutate();
  };
  return { isRefreshing, refresh };
}

export function useDownload(refuge: Location, { keepFresh = false } = {}) {
  const { id, name } = refuge;
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const client = useQueryClient();
  const offline = useIsCutOff();
  const noDownload = useObstacle('downloads.offline');
  const noRefresh = useObstacle('downloads.offlineRefresh');
  const { copies, isAvailable, limit, isFull, remove, isLeaving, restore } = useDownloads();
  const copy = copies.find((item) => item.refuge.id === id) ?? null;
  const isDownloading = useIsMutating({ mutationKey: [...KEY, id] }) > 0;
  const { mutateAsync } = useMutation({
    mutationKey: [...KEY, id],
    mutationFn: () => downloadRepository.save(id),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });

  const refreshed = useRef(false);
  const savedAt = copy?.savedAt;
  useEffect(() => {
    if (!keepFresh || refreshed.current || offline || !savedAt || Date.now() - Date.parse(savedAt) < DAY_MS) return;
    refreshed.current = true;
    mutateAsync().catch(() => undefined);
  }, [keepFresh, mutateAsync, offline, savedAt]);

  const download = () => {
    if (isFull) return;
    if (isLeaving(id)) return restore(id);
    if (noDownload) return show(noDownload, undefined, 'warning');
    mutateAsync().then(() => show(t('downloads.done', { name })), () => show(t('downloads.failed'), undefined, 'warning'));
  };
  const refresh = () => {
    if (noRefresh) show(noRefresh, undefined, 'warning');
    else mutateAsync().then(() => show(t('downloads.refreshed', { name })), () => show(t('downloads.failed'), undefined, 'warning'));
  };
  return { refresh, isAvailable, copy, limit, isFull, isDownloading, offline, download, remove: () => remove(refuge) };
}
