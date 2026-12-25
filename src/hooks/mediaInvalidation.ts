/**
 * Invalidacions de React Query compartides per tots els fluxos de mitjans
 * (pujada, esborrat, experiències i moderació). Mòdul sense dependències natives.
 */
import { QueryClient, type Query } from '@tanstack/react-query';
import { queryKeys } from '../config/queryClient';
import type { Location } from '../models';

/** Preferits i visitats, de qualsevol usuari: també porten la foto de cada refugi. */
const isSavedList = ({ queryKey }: Pick<Query, 'queryKey'>) => queryKey[0] === 'users' && (queryKey[2] === 'favouriteRefuges' || queryKey[2] === 'visitedRefuges');

/** Treu una foto de totes les targetes que ja són a la memòria, sense esperar que el servidor torni a enviar les llistes. */
export function dropMediaFromRefuges(queryClient: QueryClient, refugeId: string, mediaKey: string) {
  const without = <T,>(item: T): T => {
    const refuge = item as unknown as Partial<Location> | null | undefined;
    if (refuge?.id !== refugeId || !refuge.images_metadata?.some(({ key }) => key === mediaKey)) return item;
    return { ...item, images_metadata: refuge.images_metadata.filter(({ key }) => key !== mediaKey) };
  };
  // Els visitats amb data porten el refugi a dins
  const update = <T,>(item: T): T => {
    const nested = (item as unknown as { refuge?: unknown } | null | undefined)?.refuge;
    return nested && typeof nested === 'object' ? { ...item, refuge: without(nested) } : without(item);
  };
  queryClient.setQueriesData({ predicate: (query) => query.queryKey[0] === 'refuges' || isSavedList(query) }, (data: unknown) => (Array.isArray(data) ? data.map(update) : update(data)));
}

/**
 * Invalida totes les dades que depenen dels mitjans d'un refugi/usuari:
 * `['refuges','detail',id]`, `['refugeMedia',id]`, `['experiences','refuge',id]`,
 * `['refuges','list']`, les llistes de preferits i visitats, i `['users','detail',uid]` (o tot `['users','detail']` si no hi ha uid).
 */
export function invalidateMediaQueries(
  queryClient: QueryClient,
  { refugeId, uid, keepExperiences = false }: { refugeId?: string; uid?: string; /** La llista d'experiències ja és bona: tornar-la a demanar podria ressuscitar l'esborrada. */ keepExperiences?: boolean }
) {
  if (refugeId) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.refuge(refugeId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.refugeMedia(refugeId) });
    if (!keepExperiences) void queryClient.invalidateQueries({ queryKey: queryKeys.refugeExperiences(refugeId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.refugesList() });
    void queryClient.invalidateQueries({ predicate: isSavedList });
  }
  // Comptador de fotos de l'usuari / avatar
  void queryClient.invalidateQueries({ queryKey: uid ? queryKeys.user(uid) : ['users', 'detail'] });
}
