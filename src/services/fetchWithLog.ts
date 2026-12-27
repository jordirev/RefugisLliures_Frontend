export function logApi(method: string, url: string, extra?: any) {
  if (!__DEV__) return;
  const now = new Date();
  const time = now.toISOString();
  let extraStr = '';
  try {
    if (extra !== undefined) {
      extraStr = typeof extra === 'string' ? extra : JSON.stringify(extra);
    }
  } catch (e) {
  }
  console.log(`[API] ${time} ${method.toUpperCase()} ${url}${extraStr ? ' ' + extraStr : ''}`);
}

export async function fetchWithLog(input: RequestInfo, init?: RequestInit) {
  const method = (init && init.method) ? init.method : 'GET';
  const urlStr = typeof input === 'string' ? input : (input as Request).url;

  logApi(method, urlStr, undefined);

  const originalFetch: any = (global as any)?.__originalFetch || (global as any)?.fetch;

  if (!__DEV__) return (originalFetch && originalFetch !== fetchWithLog ? originalFetch : fetch)(input as any, init as any);

  const start = Date.now();

  const doFetch = async (fetchImpl: any) => {
    try {
      const res: Response = await fetchImpl(input as any, init as any);
      const duration = Date.now() - start;

      let bodySnippet: string | undefined;
      try {
        // clone response if possible (some RN fetch impl may not support clone)
        const cloned = (res && (res as any).clone) ? (res as any).clone() : res;
        const text = await cloned.text();
        if (text) {
          bodySnippet = text.length > 300 ? text.substring(0, 300) + '...' : text;
        }
      } catch (e) {
      }

      const statusMsg = `${res.status} ${res.statusText || ''}`.trim();
      if (!res.ok) {
        logApi(method, urlStr, `status=${statusMsg} timeMs=${duration}${bodySnippet ? ' error="' + bodySnippet.replaceAll(/\n/g, ' ') + '"' : ''}`);
      } else {
        logApi(method, urlStr, `status=${statusMsg} timeMs=${duration}`);
      }

      return res;
    } catch (err: any) {
      const duration = Date.now() - start;
      const em = err && err.message ? err.message : String(err);
      logApi(method, urlStr, `ERROR timeMs=${duration} message="${em}"`);
      throw err;
    }
  };

  if (originalFetch && originalFetch !== fetchWithLog) {
    return doFetch(originalFetch);
  }

  return doFetch(fetch);
}
