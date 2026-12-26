/**
 * Codis i dades dels 409 de les propostes. En un fitxer a part: la interfície els necessita, i
 * importar-los del servei arrossegaria l'API i Firebase també en el mode de proves.
 */

/** Codi del 409 en proposar un refugi nou massa semblant a un d'existent */
export const POSSIBLE_DUPLICATES_CODE = 'possible_duplicates';

/** Codis del 409 en aprovar: enllaç ja usat per un altre refugi / proposta ja revisada */
export const LINK_ALREADY_USED_CODE = 'link_already_used';
export const REFUGE_NOT_FOUND_CODE = 'refuge_not_found';
export const ALREADY_REVIEWED_CODE = 'already_reviewed';

/** Refugi proper amb nom semblant que el backend retorna al 409 `possible_duplicates` */
export interface PossibleDuplicate {
  id: string;
  name: string;
  distance_m: number;
}
