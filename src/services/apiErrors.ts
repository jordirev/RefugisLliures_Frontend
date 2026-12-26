/**
 * Utilitats per interpretar els errors del backend de manera estructurada.
 *
 * El backend retorna codis d'error explícits (p. ex. `age_not_confirmed`, `user_blocked`,
 * `not_owner`, `underage`) però la clau on van pot variar segons la vista
 * (`code`, `error_code`, `error` o `detail`). Aquí es normalitza perquè la UI
 * decideixi pel codi i mai pel text del missatge (vegeu docs/GOTCHAS.md).
 */

/** El missatge no ha arribat al servidor, o no se sap si hi ha arribat. */
export const NO_NETWORK_CODE = 'network';

/** 429 del límit de peticions: cal esperar. No és el de la quota de pujades (`too_many_pending_uploads`). */
export const RATE_LIMITED_CODE = 'rate_limited';

/** 403 del bloqueig automàtic: massa peticions sense esperar. Passa sol al cap d'una estona. */
export const TEMPORARILY_BLOCKED_CODE = 'temporarily_blocked';

/** No és culpa del que s'envia: el mateix, més tard, s'acceptarà. */
export const mustWait = (error: any) => error?.code === RATE_LIMITED_CODE || error?.code === TEMPORARILY_BLOCKED_CODE;

/** 403 d'App Check: el servidor no ha pogut comprovar que la petició ve de l'app autèntica. */
export const APP_CHECK_FAILED_CODE = 'app_check_failed';

/**
 * Error d'API amb codi i status HTTP
 */
export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * Busca un codi d'error conegut dins del cos de la resposta.
 *
 * @param body - Cos JSON de la resposta (o qualsevol valor)
 * @param knownCodes - Codis que interessen; si es passa, només es retorna un d'aquests
 * @returns El codi trobat o null
 */
export function extractApiErrorCode(body: any, knownCodes?: readonly string[]): string | null {
  if (!body || typeof body !== 'object') {
    if (typeof body === 'string' && (!knownCodes || knownCodes.includes(body))) return body;
    return null;
  }

  const candidates: unknown[] = [
    body.code,
    body.error_code,
    body.error,
    body.detail,
    body.reason,
    body?.detail?.code,
    body?.error?.code,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate) continue;
    if (!knownCodes) return candidate;
    if (knownCodes.includes(candidate)) return candidate;
    // El codi pot venir dins d'un missatge (p. ex. "age_not_confirmed: ...")
    const found = knownCodes.find((code) => candidate.includes(code));
    if (found) return found;
  }
  return null;
}

/**
 * Llegeix el cos JSON d'una resposta sense llançar si no és JSON.
 */
export async function readJsonSafe(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Codis 403 que poden respondre els POST/PATCH d'escriptura de contingut
 * (visites, reformes, dubtes i respostes): usuari bloquejat per moderació o
 * edat no confirmada.
 */
export const CONTENT_WRITE_ERROR_CODES = ['user_blocked', 'age_not_confirmed'] as const;

/**
 * Construeix un `ApiError` a partir d'una resposta HTTP d'error del backend
 * (`{error, code, message}`). El `code` es llegeix del cos, mai del text del missatge.
 *
 * @param response - Resposta no OK
 * @param fallbackMessage - Missatge si el cos no en porta
 * @param options.knownCodes - Codis admesos; qualsevol altre queda com a `defaultCode`
 * @param options.defaultCode - Codi si el cos no en porta cap de conegut (per defecte `unknown`)
 */
export async function buildApiError(
  response: Response,
  fallbackMessage: string,
  options: { knownCodes?: readonly string[]; defaultCode?: string } = {}
): Promise<ApiError> {
  const { knownCodes, defaultCode = 'unknown' } = options;
  const data = await readJsonSafe(response);
  let code: string | null = null;
  if (data && typeof data.code === 'string' && (!knownCodes || knownCodes.includes(data.code))) {
    code = data.code;
  } else if (knownCodes) {
    code = extractApiErrorCode(data, knownCodes);
  }
  const message =
    (data && typeof data.message === 'string' && data.message) ||
    (data && typeof data.error === 'string' && data.error) ||
    fallbackMessage;
  return new ApiError(message, code || defaultCode, response.status, data);
}

/** 403 d'una escriptura de contingut: compte bloquejat o edat sense confirmar. `others` són altres codis que hi pot respondre. */
export const contentWriteError = (response: Response, message: string, others: readonly string[] = [], defaultCode = 'forbidden') =>
  buildApiError(response, message, { knownCodes: [...CONTENT_WRITE_ERROR_CODES, ...others], defaultCode });

/** Textos per a una resposta que ha fallat, segons l'status. */
interface FailureTexts {
  /** Es diu sempre això, digui el que digui el servidor. */
  fixed?: Record<number, string>;
  /** Només si el servidor no ho explica. */
  fallback?: Record<number, string>;
  /** Per a la resta, si el servidor no ho explica. */
  other?: string;
}

/** L'error d'una resposta que ha fallat i que no porta cap codi que l'app hagi de distingir. `body`, si ja s'ha llegit. */
export async function failure(response: Response, { fixed, fallback, other }: FailureTexts = {}, body?: any): Promise<Error> {
  const { status, statusText } = response;
  if (fixed?.[status]) return new Error(fixed[status]);
  const data = body === undefined ? await readJsonSafe(response) : body;
  const plain = `Error ${status}: ${statusText}`;
  return new Error(data ? data.error || fallback?.[status] || other || plain : plain);
}

/** Textos que diuen el mateix a tot arreu. */
export const COMMON_FAILURES = {
  401: 'No estàs autenticat. Si us plau, inicia sessió.',
  500: 'Error del servidor. Si us plau, intenta-ho més tard.',
};

/** Els `details` d'un 400 de validació, un text per camp. */
export const detailLines = (details: Record<string, string | string[]>) =>
  Object.entries(details).map(([field, messages]) => `${field}: ${[messages].flat().join(', ')}`);

/** Motius pels quals un fitxer no s'ha publicat i que es resolen tornant-hi: el fitxer no té cap problema. */
const RETRIABLE_REASONS = ['put_failed', 'missing_object', 'retry_later'];
export const isRetriable = ({ reason }: { reason: string }) => RETRIABLE_REASONS.includes(reason);
