import { useEffect, useSyncExternalStore } from 'react';
import { MAP_ZONES } from '../../config/mapZones';
import { queryClient, queryKeys } from '../../config/queryClient';
import { offlineMapRepository, type OfflineZoneStatus } from '../../repositories';

interface OfflineMapState {
  zones: Readonly<Record<string, OfflineZoneStatus>>;
  current: string | null;
  queue: readonly string[];
  failed: string | null;
  minutesLeft: number | null;
}

let state: OfflineMapState = { zones: {}, current: null, queue: [], failed: null, minutesLeft: null };
let controller: AbortController | null = null;
let loaded = false;
let running = false;
const listeners = new Set<() => void>();
const update = (change: Partial<OfflineMapState>) => {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
};
const refresh = async () => {
  update({ zones: await offlineMapRepository.status() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.downloads() });
};

async function downloadOne(id: string) {
  controller = new AbortController();
  const { signal } = controller;
  const before = state.zones[id];
  const from = before?.progress ?? 0;
  const startedAt = Date.now();
  let shown = -1;
  update({ current: id, failed: null, minutesLeft: null });
  const show = (progress: number) => {
    const percent = Math.floor(progress * 100);
    if (percent === shown || progress < from) return;
    shown = percent;
    const advanced = progress - from;
    const minutesLeft = advanced > 0.01 ? Math.max(1, Math.ceil((((Date.now() - startedAt) / advanced) * (1 - progress)) / 60_000)) : null;
    update({ zones: { ...state.zones, [id]: { progress, isComplete: before?.isComplete ?? false, downloadedAt: before?.downloadedAt ?? null, sizeMb: before?.sizeMb ?? 0 } }, minutesLeft });
  };
  const finished = await offlineMapRepository.download(id, show, signal).catch(() => false);
  await refresh();
  update({ current: null, failed: !finished && !signal.aborted ? id : null });
}

async function download(id: string) {
  if (state.current === id || state.queue.includes(id)) return;
  update({ queue: [...state.queue, id] });
  if (running) return;
  running = true;
  while (state.queue.length) {
    const [next, ...rest] = state.queue;
    update({ queue: rest });
    await downloadOne(next);
    if (state.failed) update({ queue: [] });
  }
  running = false;
}

function stop(id: string) {
  if (state.current === id) controller?.abort();
  else update({ queue: state.queue.filter((item) => item !== id) });
}

async function remove(id: string) {
  await offlineMapRepository.remove(id);
  await refresh();
}

const MB_PER_TILE = 0.045;
const MB_PER_REFUGE = 0.25;
const estimates = new Map<string, number>();
export function estimatedMb(id: string, refuges: number) {
  const tiles = estimates.get(id) ?? offlineMapRepository.tileCount(id) * MB_PER_TILE;
  estimates.set(id, tiles);
  return Math.max(5, Math.round((tiles + refuges * MB_PER_REFUGE) / 5) * 5);
}

export function useOfflineMap() {
  const current = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => state, () => state);
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    refresh().catch(() => undefined);
  }, []);
  const ready = MAP_ZONES.filter(({ id }) => current.zones[id]?.isComplete);
  return { ...current, ready, isAvailable: offlineMapRepository.isAvailable, download, stop, remove };
}
