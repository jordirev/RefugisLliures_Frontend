import { fetchWithLog } from './fetchWithLog';
import { getAuthToken } from './authToken';
import { APP_CHECK_HEADER, getAppCheckToken, needsAppCheck } from './appCheck';
import { ApiError, APP_CHECK_FAILED_CODE, NO_NETWORK_CODE, RATE_LIMITED_CODE, readJsonSafe, TEMPORARILY_BLOCKED_CODE } from './apiErrors';
import { idempotencyKeys } from './idempotencyKeys';
import { rejectedSession } from './rejectedSession';
import { requestPace } from './requestPace';
import { serverStatus } from './serverStatus';
import i18n from '../i18n';

const MAX_TURNS = 3;

interface ApiClientOptions extends RequestInit {
  skipAuth?: boolean;
  skipRetry?: boolean;
}

const reach = (input: RequestInfo, init: RequestInit) =>
  serverStatus.watch(fetchWithLog(input, init).catch((error: any) => {
    throw error?.name === 'AbortError' ? error : new ApiError(error?.message ?? String(error), NO_NETWORK_CODE, 0);
  }), (response) => response?.status >= 500);

export async function apiClient(
  input: RequestInfo,
  options: ApiClientOptions = {}
): Promise<Response> {
  const { skipAuth = false, skipRetry = false, ...fetchOptions } = options;

  let token: string | null = null;
  if (!skipAuth) {
    token = await getAuthToken();
    if (token) {
      fetchOptions.headers = {
        ...fetchOptions.headers,
        'Authorization': `Bearer ${token}`
      };
    }
  }

  if (i18n.language) fetchOptions.headers = { 'Accept-Language': i18n.language, ...fetchOptions.headers };

  const sending = fetchOptions.method === 'POST'
    ? await idempotencyKeys.take(typeof input === 'string' ? input : input.url, fetchOptions.body)
    : null;
  if (sending) fetchOptions.headers = { ...fetchOptions.headers, 'Idempotency-Key': sending.key };

  const attestation = needsAppCheck(fetchOptions.method, typeof input === 'string' ? input : input.url) ? await getAppCheckToken() : null;
  if (attestation) fetchOptions.headers = { ...fetchOptions.headers, [APP_CHECK_HEADER]: attestation };

  const isRead = fetchOptions.method === 'GET';
  if (isRead) await requestPace.turn();
  let response = await reach(input, fetchOptions);
  for (let turn = 1; isRead && response.status === 429 && turn < MAX_TURNS; turn += 1) {
    const data = await readJsonSafe(response.clone());
    if (data?.code !== RATE_LIMITED_CODE || !requestPace.slowDown(data.retry_after)) break;
    await requestPace.turn();
    response = await reach(input, fetchOptions);
  }

  if (response.status !== 401) {
    if (token) rejectedSession.clear();
  } else if (!skipRetry && !rejectedSession.isRejected(token)) {
    try {
      const newToken = await getAuthToken(true);
      
      if (newToken) {
        fetchOptions.headers = {
          ...fetchOptions.headers,
          'Authorization': `Bearer ${newToken}`
        };
        
        response = await reach(input, fetchOptions);
        if (response.status === 401) rejectedSession.mark(newToken);
        else rejectedSession.clear();
      }
    } catch (error) {
      console.error('[apiClient] Error refrescant token:', error);
    }
  }

  await sending?.settle(response.status);

  if (response.status === 429 || response.status === 403) {
    const data = await readJsonSafe(response.clone());
    if (data?.code === RATE_LIMITED_CODE || data?.code === APP_CHECK_FAILED_CODE || data?.code === TEMPORARILY_BLOCKED_CODE) {
      throw new ApiError(data.message, data.code, response.status, data);
    }
  }
  return response;
}

export async function apiGet(url: string, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'GET'
  });
}

const withBody = (method: 'POST' | 'PATCH' | 'PUT') => (url: string, body: any, options: ApiClientOptions = {}): Promise<Response> =>
  apiClient(url, {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...options.headers },
    body: JSON.stringify(body),
  });

export const apiPost = withBody('POST');
export const apiPatch = withBody('PATCH');
export const apiPut = withBody('PUT');

export async function apiDelete(url: string, options: ApiClientOptions = {}): Promise<Response> {
  return apiClient(url, {
    ...options,
    method: 'DELETE'
  });
}
