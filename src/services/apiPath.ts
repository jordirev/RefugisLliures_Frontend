/**
 * Trossos variables de les adreces de l'API: un id només hi entra si té el format dels del servidor.
 */
import { isSafeId } from '../utils/ids';
import { ApiError } from './apiErrors';

const invalid = () => new ApiError('Identificador no vàlid', 'invalid_id', 400);

/** Un id dins d'una adreça. Llança si no en té el format. */
export function pathId(id: string): string {
  const text = String(id ?? '');
  if (!isSafeId(text)) throw invalid();
  return text;
}

/** Un tros que no és un id (la clau d'un fitxer): es codifica. `.` i `..` no es poden codificar i no s'accepten. */
export function pathSegment(text: string): string {
  if (!text || text === '.' || text === '..') throw invalid();
  return encodeURIComponent(text);
}
