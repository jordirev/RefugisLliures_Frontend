import { useEffect, useSyncExternalStore } from 'react';
import { MAP_ZONES } from '../../config/mapZones';
import { queryClient, queryKeys } from '../../config/queryClient';
import { offlineMapRepository, type OfflineZoneStatus } from '../../repositories';

interface OfflineMapState {
  zones: Readonly<Record<string, OfflineZoneStatus>>;
  /** La que es baixa ara, i les que esperen torn. */
  current: string | null;
  queue: readonly string[];
  failed: string | null;
  /** Minuts que falten de la que es baixa, o `null` mentre no es pot calcular. */
  minutesLeft: number | null;
}

/** Fora de React: la baixada continua encara que se surti de la pantalla. */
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
  // Amb la zona venen i se'n van refugis baixats, encara que ja s'hagi sortit d'aquesta pantalla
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
    // En reprendre, el que ja hi era passa de cop: no ha de semblar que torna a començar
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
  // Si una falla, la resta també es deixen: segurament no hi ha connexió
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

/** Mides mitjanes: serveixen per dir quant ocuparà una zona abans de baixar-la. */
const MB_PER_TILE = 0.045;
/** Andorra, amb 76 refugis, n'ocupa 16. */
const MB_PER_REFUGE = 0.25;
const estimates = new Map<string, number>();
export function estimatedMb(id: string, refuges: number) {
  const tiles = estimates.get(id) ?? offlineMapRepository.tileCount(id) * MB_PER_TILE;
  estimates.set(id, tiles);
  return Math.max(5, Math.round((tiles + refuges * MB_PER_REFUGE) / 5) * 5);
}

/** Façana del mapa sense connexió: quines zones hi ha baixades i com baixar-ne, aturar-les o treure-les. */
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
