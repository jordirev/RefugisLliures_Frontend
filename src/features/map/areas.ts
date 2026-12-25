import type { Location } from '../../models';

export interface Area { name: string | null; refuges: readonly Location[] }

const byName = new Intl.Collator();
/** Les zones de cada llista ja ordenada: tornar a un ordre d'abans no les torna a fer. */
const done = new WeakMap<readonly Location[], Area[]>();

/**
 * Els mateixos refugis, classificats pel seu municipi. A dins de cada zona conserven l'ordre que portaven.
 * `keepOrder` posa primer la zona del primer refugi (la més propera); si no, van per ordre alfabètic.
 */
export function groupByTown(refuges: readonly Location[], keepOrder: boolean): Area[] {
  const known = done.get(refuges) ?? group(refuges, keepOrder);
  done.set(refuges, known);
  return known;
}

function group(refuges: readonly Location[], keepOrder: boolean): Area[] {
  const areas = new Map<string | null, Location[]>();
  for (const refuge of refuges) {
    const town = refuge.region || refuge.departement || null;
    const area = areas.get(town);
    if (area) area.push(refuge);
    else areas.set(town, [refuge]);
  }
  return [...areas].map(([name, items]) => ({ name, refuges: items })).sort((a, b) => {
    // Els que no diuen on són, al final
    if (a.name === null || b.name === null) return a.name === null ? 1 : -1;
    return keepOrder ? 0 : byName.compare(a.name, b.name);
  });
}
