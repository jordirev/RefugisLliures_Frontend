import { fetchWithLog } from './fetchWithLog';
import { AuthService } from './AuthService';
import { APP_CHECK_HEADER, getAppCheckToken } from './appCheck';
import { ApiError, APP_CHECK_FAILED_CODE, NO_NETWORK_CODE, RATE_LIMITED_CODE, readJsonSafe } from './apiErrors';
import { idempotencyKeys } from './idempotencyKeys';
import { rejectedSession } from './rejectedSession';
import i18n from '../i18n';

/**
 * Client HTTP amb gestió automàtica de tokens expirats
 * 
 * Aquest servei intercepta les respostes HTTP i detecta errors 401 (Unauthorized).
 * Quan detecta un token expirat:
 * 1. Refresca automàticament el token amb Firebase
 * 2. Reintenta la petició original amb el nou token
 * 3. Retorna la resposta exitosa o l'error si el refresc falla
 * 4. Si el token nou també es rebutja, ho recorda i no hi torna fins que canviï
 * 
 * També posa a cada POST la capçalera `Idempotency-Key` (vegeu `idempotencyKeys.ts`): si la connexió cau i es torna
 * a enviar el mateix, el servidor pot reconèixer que és repetit. Els serveis no n'han de fer res.
 * 
 * Els POST també porten el token d'App Check (vegeu `appCheck.ts`), que el servidor exigeix per crear contingut.
 * 
 * Això millora l'experiència d'usuari evitant que hagin de tornar a fer login
 * quan el seu token expira durant l'ús de l'aplicació.
 */

interface ApiClientOptions extends RequestInit {
  skipAuth?: boolean; // Si true, no afegeix el header Authorization
  skipRetry?: boolean; // Si true, no reintenta en cas de 401
}

/** Si `fetch` falla no hi ha hagut resposta: porta un codi perquè qui escriu ho pugui desar i enviar després. */
const reach = (input: RequestInfo, init: RequestInit) =>
  fetchWithLog(input, init).catch((error: any) => {
    throw error?.name === 'AbortError' ? error : new ApiError(error?.message ?? String(error), NO_NETWORK_CODE, 0);
  });

/**
 * Realitza una petició HTTP amb gestió automàtica de tokens
 * 
 * @param input - URL o Request object
 * @param options - Opcions de la petició (headers, method, body, etc.)
 * @returns Promise amb la resposta HTTP
 * 
 * @example
 * ```typescript
 * const response = await apiClient('https://api.example.com/users', {
 *   method: 'GET'
 * });
 * ```
 */
export async function apiClient(
  input: RequestInfo,
  options: ApiClientOptions = {}
): Promise<Response> {
  const { skipAuth = false, skipRetry = false, ...fetchOptions } = options;

  // Afegir token d'autenticació si no s'ha de saltar
  let token: string | null = null;
  if (!skipAuth) {
    token = await AuthService.getAuthToken();
    if (token) {
      fetchOptions.headers = {
        ...fetchOptions.headers,
        'Authorization': `Bearer ${token}`
      };
    }
  }

  // L'idioma triat a l'app, no el del telèfon: el backend hi tradueix les descripcions dels refugis
  if (i18n.language) fetchOptions.headers = { 'Accept-Language': i18n.language, ...fetchOptions.headers };

  // Només els POST: repetir un PATCH, un PUT o un DELETE deixa el mateix resultat
  const sending = fetchOptions.method === 'POST'
    ? await idempotencyKeys.take(typeof input === 'string' ? input : input.url, fetchOptions.body)
    : null;
  if (sending) fetchOptions.headers = { ...fetchOptions.headers, 'Idempotency-Key': sending.key };

  // El backend només l'exigeix en alguns POST: les lectures no l'han d'esperar
  const attestation = fetchOptions.method === 'POST' ? await getAppCheckToken() : null;
  if (attestation) fetchOptions.headers = { ...fetchOptions.headers, [APP_CHECK_HEADER]: attestation };

  // Fer la petició inicial
  let response = await reach(input, fetchOptions);

  // Si la resposta és 401 i no s'ha de saltar el retry, intentar refrescar el token
  if (response.status !== 401) {
    if (token) rejectedSession.clear();
  } else if (!skipRetry && !rejectedSession.isRejected(token)) {
    try {
      // Refrescar el token
      const newToken = await AuthService.getAuthToken(true); // forceRefresh = true
      
      if (newToken) {
        // Actualitzar el header amb el nou token
        fetchOptions.headers = {
          ...fetchOptions.headers,
          'Authorization': `Bearer ${newToken}`
        };
        
        // Reintentar la petició amb el nou token
        response = await reach(input, fetchOptions);
        if (response.status === 401) rejectedSession.mark(newToken);
        else rejectedSession.clear();
      }
    } catch (error) {
      console.error('[apiClient] Error refrescant token:', error);
      // Retornar la resposta 401 original si el refresc falla
    }
  }

  await sending?.settle(response.status);

  // El límit de peticions i App Check poden saltar en moltes rutes: es llancen aquí perquè cap servei els hagi de conèixer
  if (response.status === 429 || response.status === 403) {
    const data = await readJsonSafe(response.clone());
    if (data?.code === RATE_LIMITED_CODE || data?.code === APP_CHECK_FAILED_CODE) {
      throw new ApiError(data.message, data.code, response.status, data);
    }
  }
  return response;
}

/**
 * Crea headers estàndard per peticions JSON
 * 
 * @param includeAuth - Si s'ha d'incloure el token d'autenticació
 * @returns Promise amb els headers configurats
 */
export async function getDefaultHeaders(includeAuth: boolean = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (includeAuth) {
    const token = await AuthService.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

/**
 * Helper per fer peticions GET amb gestió automàtica de tokens
 */
export async function apiGet(url: string, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'GET'
  });
}

/**
 * Helper per fer peticions POST amb gestió automàtica de tokens
 */
export async function apiPost(url: string, body: any, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    body: JSON.stringify(body)
  });
}

/**
 * Helper per fer peticions PATCH amb gestió automàtica de tokens
 */
export async function apiPatch(url: string, body: any, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    body: JSON.stringify(body)
  });
}

/**
 * Helper per fer peticions PUT amb gestió automàtica de tokens
 */
export async function apiPut(url: string, body: any, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    body: JSON.stringify(body)
  });
}

/**
 * Helper per fer peticions DELETE amb gestió automàtica de tokens
 */
export async function apiDelete(url: string, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'DELETE'
  });
}
