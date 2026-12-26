export const NO_NETWORK_CODE = 'network';

export const RATE_LIMITED_CODE = 'rate_limited';

export const TEMPORARILY_BLOCKED_CODE = 'temporarily_blocked';

export const mustWait = (error: any) => error?.code === RATE_LIMITED_CODE || error?.code === TEMPORARILY_BLOCKED_CODE;

export const APP_CHECK_FAILED_CODE = 'app_check_failed';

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
    const found = knownCodes.find((code) => candidate.includes(code));
    if (found) return found;
  }
  return null;
}

export async function readJsonSafe(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export const CONTENT_WRITE_ERROR_CODES = ['user_blocked', 'age_not_confirmed'] as const;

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

export const contentWriteError = (response: Response, message: string, others: readonly string[] = [], defaultCode = 'forbidden') =>
  buildApiError(response, message, { knownCodes: [...CONTENT_WRITE_ERROR_CODES, ...others], defaultCode });

interface FailureTexts {
  fixed?: Record<number, string>;
  fallback?: Record<number, string>;
  other?: string;
}

export async function failure(response: Response, { fixed, fallback, other }: FailureTexts = {}, body?: any): Promise<Error> {
  const { status, statusText } = response;
  if (fixed?.[status]) return new Error(fixed[status]);
  const data = body === undefined ? await readJsonSafe(response) : body;
  const plain = `Error ${status}: ${statusText}`;
  return new Error(data ? data.error || fallback?.[status] || other || plain : plain);
}

export const COMMON_FAILURES = {
  401: 'No estàs autenticat. Si us plau, inicia sessió.',
  500: 'Error del servidor. Si us plau, intenta-ho més tard.',
};

export const detailLines = (details: Record<string, string | string[]>) =>
  Object.entries(details).map(([field, messages]) => `${field}: ${[messages].flat().join(', ')}`);

const RETRIABLE_REASONS = ['put_failed', 'missing_object', 'retry_later'];
export const isRetriable = ({ reason }: { reason: string }) => RETRIABLE_REASONS.includes(reason);
