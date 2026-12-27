import { apiClient, apiGet, apiPost, apiPatch, apiDelete } from '../../../services/apiClient';
import { getAuthToken } from '../../../services/authToken';
import { rejectedSession } from '../../../services/rejectedSession';
import { requestPace } from '../../../services/requestPace';
import { fetchWithLog } from '../../../services/fetchWithLog';

jest.mock('../../../services/fetchWithLog');
jest.mock('../../../services/authToken');
const mockAppCheckToken = jest.fn();
jest.mock('../../../services/appCheck', () => ({ ...jest.requireActual('../../../services/appCheck'), getAppCheckToken: () => mockAppCheckToken() }));
const mockI18n: { language?: string } = {};
jest.mock('../../../i18n', () => ({ __esModule: true, get default() { return mockI18n; } }));

const mockedFetchWithLog = fetchWithLog as jest.MockedFunction<typeof fetchWithLog>;
const mockedGetAuthToken = getAuthToken as jest.MockedFunction<typeof getAuthToken>;

describe('apiClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    rejectedSession.clear();
    requestPace.reset();
    console.log = jest.fn();
    console.error = jest.fn();
  });

  describe('límit de peticions', () => {
    const answer = (body: unknown) => mockedFetchWithLog.mockResolvedValue(new Response(JSON.stringify(body), { status: 429 }));
    beforeEach(() => { mockedGetAuthToken.mockResolvedValue('t'); });

    it('un 429 rate_limited es llança amb el codi, sense repetir la petició', async () => {
      answer({ code: 'rate_limited', message: 'Massa peticions', retry_after: 42 });
      await expect(apiGet('https://api.test.com/refuges/')).rejects.toMatchObject({ code: 'rate_limited', status: 429, details: { retry_after: 42 } });
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(1);
    });

    it('el bloqueig automàtic es llança amb el codi', async () => {
      mockedFetchWithLog.mockResolvedValue(new Response(JSON.stringify({ code: 'temporarily_blocked', message: 'Aturat', retry_after: 3600 }), { status: 403 }));
      await expect(apiPost('https://api.test.com/doubts/', {})).rejects.toMatchObject({ code: 'temporarily_blocked', status: 403 });
    });

    it('una lectura espera els segons que diu el servidor i hi torna; una escriptura, no', async () => {
      jest.useFakeTimers();
      try {
        const wait = () => new Response(JSON.stringify({ code: 'rate_limited', retry_after: 1 }), { status: 429 });
        mockedFetchWithLog.mockReset().mockResolvedValueOnce(wait()).mockResolvedValue(new Response('{}', { status: 200 }));
        const reading = apiGet('https://api.test.com/refuges/1/');
        await jest.advanceTimersByTimeAsync(900);
        expect(mockedFetchWithLog).toHaveBeenCalledTimes(1);
        await jest.advanceTimersByTimeAsync(200);
        expect((await reading).status).toBe(200);
        expect(mockedFetchWithLog).toHaveBeenCalledTimes(2);

        mockedFetchWithLog.mockReset().mockResolvedValue(wait());
        await expect(apiPost('https://api.test.com/doubts/', {})).rejects.toMatchObject({ code: 'rate_limited' });
        expect(mockedFetchWithLog).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it('després d\'un 429, les lectures surten d\'una en una i el servidor ja no en rebutja cap', async () => {
      jest.useFakeTimers();
      try {
        let tokens = 20;
        let last = Date.now();
        let rejected = 0;
        mockedFetchWithLog.mockReset().mockImplementation(async () => {
          tokens = Math.min(20, tokens + (Date.now() - last) / 500);
          last = Date.now();
          if (tokens < 1) {
            rejected += 1;
            return new Response(JSON.stringify({ code: 'rate_limited', retry_after: 1 }), { status: 429 });
          }
          tokens -= 1;
          return new Response('{}', { status: 200 });
        });
        let done = 0;
        const worker = async () => {
          for (let i = 0; i < 60; i += 1) {
            await Promise.all([1, 2, 3, 4].map(() => apiGet('https://api.test.com/x/')));
            done += 1;
          }
        };
        const all = Promise.all([worker(), worker(), worker()]);
        await jest.advanceTimersByTimeAsync(10 * 60_000);
        await all;
        expect(done).toBe(180);
        expect(rejected).toBeLessThan(30);
      } finally {
        jest.useRealTimers();
      }
    });

    it('un altre 429 arriba sencer al servei', async () => {
      answer({ code: 'too_many_pending_uploads' });
      const response = await apiPost('https://api.test.com/media/upload-intents/', {});
      expect(await response.json()).toEqual({ code: 'too_many_pending_uploads' });
    });
  });

  describe('App Check', () => {
    const sentHeaders = () => (mockedFetchWithLog.mock.calls[0][1]?.headers ?? {}) as Record<string, string>;
    beforeEach(() => {
      mockedGetAuthToken.mockResolvedValue('t');
      mockedFetchWithLog.mockResolvedValue(new Response('{}', { status: 200 }));
    });

    it.each([
      ['un POST', () => apiPost('https://api.test.com/doubts/', {})],
      ['un PATCH', () => apiPatch('https://api.test.com/refuges/1/visits/2027-01-02/', {})],
      ['llegir les denúncies', () => apiGet('https://api.test.com/admin/media-reports/?status=pending')],
      ['llegir els avisos', () => apiGet('https://api.test.com/users/1/moderation-notices/')],
    ])('%s porta el token', async (_name, send) => {
      mockAppCheckToken.mockResolvedValueOnce('app');
      await send();
      expect(sentHeaders()['X-Firebase-AppCheck']).toBe('app');
    });

    it('sense token, el POST s\'envia igualment', async () => {
      mockAppCheckToken.mockResolvedValueOnce(null);
      await apiPost('https://api.test.com/doubts/', {});
      expect(sentHeaders()).not.toHaveProperty('X-Firebase-AppCheck');
    });

    it('la resta de lectures no el demanen', async () => {
      await apiGet('https://api.test.com/refuges/');
      expect(mockAppCheckToken).not.toHaveBeenCalled();
    });

    it('el rebuig es llança amb el seu codi, i un altre 403 arriba sencer al servei', async () => {
      const answer = (code: string) => mockedFetchWithLog.mockResolvedValue(new Response(JSON.stringify({ code }), { status: 403 }));
      answer('app_check_failed');
      await expect(apiPost('https://api.test.com/users/', {})).rejects.toMatchObject({ code: 'app_check_failed', status: 403 });
      answer('underage');
      expect(await (await apiPost('https://api.test.com/users/', {})).json()).toEqual({ code: 'underage' });
    });
  });

  describe('apiClient', () => {
    it('ha de fer una petició GET amb token d\'autenticació per defecte', async () => {
      const mockToken = 'test-token-123';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const response = await apiClient('https://api.test.com/users');

      expect(mockedGetAuthToken).toHaveBeenCalledWith();
      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          headers: {
            'Authorization': `Bearer ${mockToken}`
          }
        })
      );
      expect(response.status).toBe(200);
    });

    it('demana les dades en l\'idioma triat a l\'app', async () => {
      mockI18n.language = 'fr';
      mockedGetAuthToken.mockResolvedValue('t');
      mockedFetchWithLog.mockResolvedValue(new Response('{}', { status: 200 }));
      await apiClient('https://api.test.com/refuges');
      expect(mockedFetchWithLog.mock.calls[0][1]?.headers).toEqual({ 'Accept-Language': 'fr', Authorization: 'Bearer t' });
      mockI18n.language = undefined;
    });

    it('ha de fer una petició sense token si skipAuth és true', async () => {
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiClient('https://api.test.com/public', { skipAuth: true });

      expect(mockedGetAuthToken).not.toHaveBeenCalled();
      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/public',
        expect.not.objectContaining({
          headers: expect.objectContaining({
            'Authorization': expect.any(String)
          })
        })
      );
    });

    it('ha de fer una petició sense token si getAuthToken retorna null', async () => {
      mockedGetAuthToken.mockResolvedValue(null);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiClient('https://api.test.com/users');

      expect(mockedGetAuthToken).toHaveBeenCalled();
      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.not.objectContaining({
          headers: expect.objectContaining({
            'Authorization': expect.any(String)
          })
        })
      );
    });

    it('ha de refrescar el token i reintentar la petició quan rep 401', async () => {
      const oldToken = 'old-token';
      const newToken = 'new-token-refreshed';
      
      mockedGetAuthToken
        .mockResolvedValueOnce(oldToken)
        .mockResolvedValueOnce(newToken);
      
      const response401 = new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        statusText: 'Unauthorized'
      });
      
      const response200 = new Response(JSON.stringify({ data: 'success' }), {
        status: 200,
        statusText: 'OK'
      });
      
      mockedFetchWithLog
        .mockResolvedValueOnce(response401)
        .mockResolvedValueOnce(response200);

      const response = await apiClient('https://api.test.com/protected');

      expect(mockedGetAuthToken).toHaveBeenCalledTimes(2);
      expect(mockedGetAuthToken).toHaveBeenNthCalledWith(1);
      expect(mockedGetAuthToken).toHaveBeenNthCalledWith(2, true);
      
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(2);
      expect(mockedFetchWithLog).toHaveBeenCalledWith('https://api.test.com/protected',
        expect.objectContaining({
          headers: { 'Authorization': `Bearer ${newToken}` }
        })
      );
      
      expect(response.status).toBe(200);
    });

    it('ha de retornar 401 si el refresc del token també falla amb 401', async () => {
      const oldToken = 'old-token';
      const newToken = 'new-token-but-invalid';
      
      mockedGetAuthToken
        .mockResolvedValueOnce(oldToken)
        .mockResolvedValueOnce(newToken);
      
      const response401First = new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401
      });
      
      const response401Second = new Response(JSON.stringify({ error: 'Still Unauthorized' }), {
        status: 401
      });
      
      mockedFetchWithLog
        .mockResolvedValueOnce(response401First)
        .mockResolvedValueOnce(response401Second);

      const response = await apiClient('https://api.test.com/protected');

      expect(response.status).toBe(401);
    });

    it('si el token renovat també es rebutja, no hi insisteix fins que canvia', async () => {
      const answer = (status: number) => Promise.resolve(new Response('{}', { status }));
      let token = 'vell';
      mockedGetAuthToken.mockImplementation(async (refresh?: boolean) => { if (refresh) token = 'nou'; return token; });
      mockedFetchWithLog.mockImplementation(() => answer(401));
      await apiClient('https://api.test.com/a');
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(2);
      await apiClient('https://api.test.com/b');
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(3);
      token = 'un altre compte';
      mockedFetchWithLog.mockImplementation(() => answer(200));
      expect((await apiClient('https://api.test.com/c')).status).toBe(200);
      expect(rejectedSession.any()).toBe(false);
    });

    it('ha de retornar 401 original si no pot obtenir un nou token', async () => {
      const oldToken = 'old-token';
      
      mockedGetAuthToken
        .mockResolvedValueOnce(oldToken)
        .mockResolvedValueOnce(null);
      
      const response401 = new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401
      });
      
      mockedFetchWithLog.mockResolvedValue(response401);

      const response = await apiClient('https://api.test.com/protected');

      expect(response.status).toBe(401);
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(1);
    });

    it('ha de gestionar errors durant el refresc del token', async () => {
      const oldToken = 'old-token';
      
      mockedGetAuthToken
        .mockResolvedValueOnce(oldToken)
        .mockRejectedValueOnce(new Error('Network error during token refresh'));
      
      const response401 = new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401
      });
      
      mockedFetchWithLog.mockResolvedValue(response401);

      const response = await apiClient('https://api.test.com/protected');

      expect(response.status).toBe(401);
    });

    it('no ha de reintentar si skipRetry és true', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const response401 = new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401
      });
      
      mockedFetchWithLog.mockResolvedValue(response401);

      const response = await apiClient('https://api.test.com/protected', { skipRetry: true });

      expect(response.status).toBe(401);
      expect(mockedGetAuthToken).toHaveBeenCalledTimes(1);
      expect(mockedFetchWithLog).toHaveBeenCalledTimes(1);
    });

    it('ha de preservar els headers existents quan afegeix el token', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const customHeaders = {
        'X-Custom-Header': 'custom-value',
        'Accept-Language': 'ca'
      };

      await apiClient('https://api.test.com/users', { 
        headers: customHeaders 
      });

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          headers: {
            'X-Custom-Header': 'custom-value',
            'Accept-Language': 'ca',
            'Authorization': `Bearer ${mockToken}`
          }
        })
      );
    });

    it('ha de passar totes les opcions de fetch correctament', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiClient('https://api.test.com/users', {
        method: 'POST',
        body: JSON.stringify({ name: 'Test' }),
        credentials: 'include',
        mode: 'cors'
      });

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'Test' }),
          credentials: 'include',
          mode: 'cors',
          headers: {
            'Authorization': `Bearer ${mockToken}`,
            'Idempotency-Key': expect.any(String)
          }
        })
      );
    });
  });

  describe('apiGet', () => {
    it('ha de fer una petició GET correctament', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const response = await apiGet('https://api.test.com/users');

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${mockToken}`
          }
        })
      );
      expect(response.status).toBe(200);
    });

    it('ha de passar opcions addicionals correctament', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ data: 'test' }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiGet('https://api.test.com/users', {
        skipAuth: false,
        headers: { 'X-Custom': 'value' }
      });

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${mockToken}`,
            'X-Custom': 'value'
          }
        })
      );
    });
  });

  describe('apiPost', () => {
    it('ha de fer una petició POST amb body JSON', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ id: 1 }), {
        status: 201
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const body = { name: 'Test User', email: 'test@example.com' };

      const response = await apiPost('https://api.test.com/users', body);

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${mockToken}`,
            'Idempotency-Key': expect.any(String)
          },
          body: JSON.stringify(body)
        })
      );
      expect(response.status).toBe(201);
    });

    it('ha de preservar headers personalitzats', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ id: 1 }), {
        status: 201
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiPost('https://api.test.com/users', { name: 'Test' }, {
        headers: { 'X-Custom': 'value' }
      });

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users',
        expect.objectContaining({
          headers: {
            'Content-Type': 'application/json',
            'X-Custom': 'value',
            'Authorization': `Bearer ${mockToken}`,
            'Idempotency-Key': expect.any(String)
          }
        })
      );
    });
  });

  describe('apiPatch', () => {
    it('ha de fer una petició PATCH amb body JSON', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ updated: true }), {
        status: 200
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const body = { name: 'Updated Name' };

      const response = await apiPatch('https://api.test.com/users/1', body);

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users/1',
        expect.objectContaining({
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${mockToken}`
          },
          body: JSON.stringify(body)
        })
      );
      expect(response.status).toBe(200);
    });
  });

  describe('apiDelete', () => {
    it('ha de fer una petició DELETE', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(null, {
        status: 204
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const response = await apiDelete('https://api.test.com/users/1');

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users/1',
        expect.objectContaining({
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${mockToken}`
          }
        })
      );
      expect(response.status).toBe(204);
    });

    it('ha de passar opcions addicionals correctament', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(null, {
        status: 204
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiDelete('https://api.test.com/users/1', {
        headers: { 'X-Reason': 'cleanup' }
      });

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/users/1',
        expect.objectContaining({
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${mockToken}`,
            'X-Reason': 'cleanup'
          }
        })
      );
    });
  });

  describe('Escenaris d\'error i límits', () => {
    it('ha de propagar errors de xarxa', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const networkError = new Error('Network request failed');
      mockedFetchWithLog.mockRejectedValue(networkError);

      await expect(apiGet('https://api.test.com/users')).rejects.toThrow('Network request failed');
    });

    it('ha de gestionar respostes amb diferents codis d\'estat', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);

      const response404 = new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404
      });
      mockedFetchWithLog.mockResolvedValueOnce(response404);

      const result404 = await apiGet('https://api.test.com/users/999');
      expect(result404.status).toBe(404);

      const response500 = new Response(JSON.stringify({ error: 'Internal Server Error' }), {
        status: 500
      });
      mockedFetchWithLog.mockResolvedValueOnce(response500);

      const result500 = await apiGet('https://api.test.com/users');
      expect(result500.status).toBe(500);

      const response403 = new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403
      });
      mockedFetchWithLog.mockResolvedValueOnce(response403);

      const result403 = await apiGet('https://api.test.com/admin');
      expect(result403.status).toBe(403);
    });

    it('ha de gestionar body buit en POST', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ created: true }), {
        status: 201
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      await apiPost('https://api.test.com/items', {});

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/items',
        expect.objectContaining({
          body: '{}'
        })
      );
    });

    it('ha de gestionar body amb objectes complexos', async () => {
      const mockToken = 'test-token';
      mockedGetAuthToken.mockResolvedValue(mockToken);
      
      const mockResponse = new Response(JSON.stringify({ created: true }), {
        status: 201
      });
      mockedFetchWithLog.mockResolvedValue(mockResponse);

      const complexBody = {
        user: {
          name: 'Test',
          nested: {
            value: 123,
            array: [1, 2, 3]
          }
        },
        metadata: {
          tags: ['tag1', 'tag2']
        }
      };

      await apiPost('https://api.test.com/complex', complexBody);

      expect(mockedFetchWithLog).toHaveBeenCalledWith(
        'https://api.test.com/complex',
        expect.objectContaining({
          body: JSON.stringify(complexBody)
        })
      );
    });
  });
});
