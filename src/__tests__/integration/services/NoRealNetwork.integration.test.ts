import { API_BASE_URL } from '../../../config/api';
import { setupMSW } from '../setup/mswServer';

setupMSW();

describe('Tests sense xarxa real', () => {
  it('bloqueja i registra una petició a la API sense handler MSW (no arriba al backend)', async () => {
    const blocked: string[] = (global as any).__blockedRequests;
    const url = `${API_BASE_URL}/ruta-sense-handler/`;

    await expect(fetch(url)).rejects.toThrow();

    expect(blocked).toContain(`GET ${url}`);
    blocked.length = 0;
  });

  it('serveix les peticions que sí tenen handler i no les registra com a bloquejades', async () => {
    const response = await fetch(`${API_BASE_URL}/users/u1/moderation-notices/`);

    expect(response.ok).toBe(true);
    await expect(response.json()).resolves.toEqual({ notices: [] });
    expect((global as any).__blockedRequests).toHaveLength(0);
  });
});
