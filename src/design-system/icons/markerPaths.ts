import type { RefugeKind } from '../tokens';

/** Dibuix de cada tipus de refugi dins de la marca rodona: el mateix al mapa, a la llegenda i a la fitxa. */
export const markerPaths: Record<RefugeKind, { d: string; width: number }> = {
  open: { d: 'M6.5 11.2 12 6.5l5.5 4.7M8 10.2v7h8v-7M10.7 17.2v-3.7h2.6v3.7', width: 1.8 },
  orri: { d: 'M6 17a6 6 0 0 1 12 0zM10.5 17v-2.3a1.5 1.5 0 0 1 3 0V17', width: 1.8 },
  emergency: { d: 'M12 7v10M7 12h10', width: 2.6 },
  shepherd: { d: 'M7.5 15.5c1.3-1 1.3-2.5 1.3-4a3.2 3.2 0 0 1 6.4 0c0 1.5 0 3 1.3 4zM11 18h2M12 6.5v1.5', width: 1.8 },
  closed: { d: 'm8.5 8.5 7 7M15.5 8.5l-7 7', width: 2.4 },
};
