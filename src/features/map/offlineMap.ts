import { useEffect, useSyncExternalStore } from 'react';
import { offlineMapRepository, type OfflineMapStatus } from '../../repositories';

interface OfflineMapState {
  status: OfflineMapStatus | null;
  downloading: boolean;
  failed: boolean;
  /** Minuts que falten, o `null` mentre no es pot calcular. */
  minutesLeft: number | null;
}

/** Fora de React: la baixada continua encara que se surti de la pantalla. */
let state: OfflineMapState = { status: null, downloading: false, failed: false, minutesLeft: null };
let controller: AbortController | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const update = (change: Partial<OfflineMapState>) => {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
};
const refresh = async () => update({ status: await offlineMapRepository.status() });

async function download() {
  if (state.downloading) return;
  controller = new AbortController();
  const { signal } = controller;
  const from = state.status?.progress ?? 0;
  const startedAt = Date.now();
  let shown = -1;
  update({ downloading: true, failed: false, minutesLeft: null });
  const finished = await offlineMapRepository
    .download((progress) => {
      const percent = Math.floor(progress * 100);
      if (percent === shown) return;
      shown = percent;
      const advanced = progress - from;
      const minutesLeft = advanced > 0.01 ? Math.max(1, Math.ceil((((Date.now() - startedAt) / advanced) * (1 - progress)) / 60_000)) : null;
      update({ status: { progress, isComplete: false, downloadedAt: null, sizeMb: 0 }, minutesLeft });
    }, signal)
    .catch(() => false);
  await refresh();
  update({ downloading: false, failed: !finished && !signal.aborted });
}

/** Façana del mapa sense connexió: què hi ha baixat i com baixar-lo, aturar-lo o eliminar-lo. */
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
  return {
    ...current,
    isAvailable: offlineMapRepository.isAvailable,
    download,
    stop: () => controller?.abort(),
    remove: async () => {
      await offlineMapRepository.clear();
      await refresh();
    },
  };
}
