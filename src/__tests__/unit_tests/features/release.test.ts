/** El que l'app publicada no pot deixar anar: registres, i dades d'un compte que ja no hi és. */
import { fetchWithLog, logApi } from '../../../services/fetchWithLog';
import { forgetPending } from '../../../features/entry/useEmailVerification';
import { EMPTY_DRAFT } from '../../../features/proposals/refugeDraft';
import { keepRefugeDraft, savedRefugeDraft } from '../../../features/proposals/savedDraft';
import { sessionRepository } from '../../../repositories';
import { startSessionCleanup } from '../../../shell/sessionCleanup';

jest.mock('../../../repositories', () => ({ sessionRepository: { onChange: jest.fn() } }));
jest.mock('../../../features/entry/useEmailVerification', () => ({ forgetPending: jest.fn() }));

describe('App publicada', () => {
  const real = { ...console };
  beforeEach(() => { (global as any).__DEV__ = false; });
  afterEach(() => { (global as any).__DEV__ = true; Object.assign(console, real); });

  it('cap petició no s\'escriu al registre, i la resposta arriba tal com és', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const response = { ok: true, clone: jest.fn(), text: jest.fn() };
    (global as any).__originalFetch = jest.fn().mockResolvedValue(response);
    expect(await fetchWithLog('https://a.example/users/marta/', { method: 'GET' })).toBe(response);
    logApi('GET', 'https://a.example/users/marta/');
    expect(log).not.toHaveBeenCalled();
    expect(response.clone).not.toHaveBeenCalled();
    delete (global as any).__originalFetch;
    log.mockRestore();
  });
  it('la consola calla', () => {
    const { log, error } = console;
    jest.isolateModules(() => { require('../../../shell/quietRelease'); });
    expect([console.log, console.error]).not.toEqual([log, error]);
    expect(console.error('correu@a.example')).toBeUndefined();
  });
});

it('en canviar de compte s\'oblida l\'esborrany, però no en entrar per primera vegada', () => {
  startSessionCleanup();
  const change = (sessionRepository.onChange as jest.Mock).mock.calls[0][0];
  const draft = () => savedRefugeDraft().draft.name;
  keepRefugeDraft({ ...savedRefugeDraft(), draft: { ...EMPTY_DRAFT, name: 'Cabana' } });
  change({ uid: 'marta', emailVerified: true });
  change({ uid: 'marta', emailVerified: true });
  expect(draft()).toBe('Cabana');
  expect(forgetPending).toHaveBeenCalled();
  (forgetPending as jest.Mock).mockClear();
  change({ uid: 'pau', emailVerified: false });
  expect(draft()).toBe('');
  expect(forgetPending).not.toHaveBeenCalled();
});
