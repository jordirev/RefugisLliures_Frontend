import AsyncStorage from '@react-native-async-storage/async-storage';

/** Cada `open` és una app acabada d'obrir: memòria buida i el que hi hagi desat al telèfon. */
const open = () => {
  let client!: typeof import('../../../services/apiClient');
  const send = jest.fn();
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: AsyncStorage }));
    jest.doMock('../../../i18n', () => ({ __esModule: true, default: {} }));
    jest.doMock('../../../services/fetchWithLog', () => ({ fetchWithLog: send }));
    jest.doMock('../../../services/AuthService', () => ({ AuthService: { getAuthToken: jest.fn().mockResolvedValue('t') } }));
    client = require('../../../services/apiClient');
  });
  const keys = () => send.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
  return { ...client, send, keys };
};
const answer = (status: number) => ({ status }) as Response;
const URL = 'https://api.test.com/doubts/';
const doubt = { refuge_id: 'r1', message: 'Hi ha aigua?' };

describe('clau contra enviaments repetits', () => {
  beforeEach(() => AsyncStorage.clear());

  it('repeteix la clau si la connexió cau i es torna a enviar el mateix', async () => {
    const app = open();
    app.send.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValue(answer(201));
    await expect(app.apiPost(URL, doubt)).rejects.toThrow('Network request failed');
    await app.apiPost(URL, doubt);
    const [first, second] = app.keys();
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  it('la recorda encara que es tanqui l\'app, sense desar el text', async () => {
    const before = open();
    before.send.mockRejectedValue(new TypeError('Network request failed'));
    await expect(before.apiPost(URL, doubt)).rejects.toThrow();
    expect(await AsyncStorage.getItem('@refugis_idempotency')).not.toContain('aigua');
    const after = open();
    after.send.mockResolvedValue(answer(201));
    await after.apiPost(URL, doubt);
    expect(after.keys()).toEqual(before.keys());
  });

  it('una clau nova si el servidor ja havia respost, o si canvia el que s\'envia', async () => {
    const app = open();
    app.send.mockResolvedValue(answer(201));
    await app.apiPost(URL, doubt);
    await app.apiPost(URL, doubt);
    await app.apiPost(URL, { ...doubt, message: 'Hi ha llenya?' });
    expect(new Set(app.keys()).size).toBe(3);
  });

  it.each([[503, true], [408, true], [400, false], [409, false]])('després d\'un %i, la clau es manté: %s', async (status, kept) => {
    const app = open();
    app.send.mockResolvedValue(answer(status));
    await app.apiPost(URL, doubt);
    await app.apiPost(URL, doubt);
    const [first, second] = app.keys();
    expect(second === first).toBe(kept);
  });

  it('dos tocs seguits porten la mateixa clau, i el reintent del 401 també', async () => {
    const app = open();
    app.send.mockResolvedValueOnce(answer(401)).mockResolvedValue(answer(201));
    await Promise.all([app.apiPost(URL, doubt), app.apiPost(URL, doubt)]);
    expect(app.keys()).toHaveLength(3);
    expect(new Set(app.keys()).size).toBe(1);
  });

  it('l\'oblida al cap de 7 dies', async () => {
    const app = open();
    app.send.mockRejectedValue(new TypeError('Network request failed'));
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    await expect(app.apiPost(URL, doubt)).rejects.toThrow();
    now.mockReturnValue(1_000 + 8 * 24 * 60 * 60 * 1000);
    await expect(app.apiPost(URL, doubt)).rejects.toThrow();
    now.mockRestore();
    expect(new Set(app.keys()).size).toBe(2);
  });

  it('envia igualment si el telèfon no pot desar res', async () => {
    const app = open();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('ple'));
    app.send.mockResolvedValue(answer(201));
    expect((await app.apiPost(URL, doubt)).status).toBe(201);
  });

  it('només els POST en porten', async () => {
    const app = open();
    app.send.mockResolvedValue(answer(200));
    await app.apiGet(URL);
    await app.apiPatch(URL, doubt);
    await app.apiDelete(URL);
    expect(app.keys()).toEqual([undefined, undefined, undefined]);
  });
});
