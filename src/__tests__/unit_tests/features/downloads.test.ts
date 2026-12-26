/** Refugis baixats: què s'hi desa, i quan surt la còpia en comptes del servidor. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { forgetProfile, keepList } from '../../../services/profileCopy';
import { withDownloads, withPhotos, COPY_PHOTOS, ZONE_PHOTOS, type CopyStore } from '../../../repositories/downloads';
import type { RefugeCopy } from '../../../repositories';

const photo = (key: string, uploaded_at: string, media_type = 'image') => ({ key, url: `https://r2/${key}`, thumb_url: `https://r2/${key}-t`, uploaded_at, creator_uid: 'u', media_type });
const connected = (isConnected: boolean) => (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected });

function setUp(copy: RefugeCopy | null = null) {
  const saved = new Map<string, RefugeCopy>(copy ? [[copy.refuge.id, copy]] : []);
  const store: CopyStore = {
    isAvailable: true,
    readAll: async () => [...saved.values()],
    read: async (id) => saved.get(id) ?? null,
    write: async (next) => { saved.set(next.refuge.id, next); },
    remove: async (id) => { saved.delete(id); },
    sizeMb: async (ids) => ids.length * 3,
  };
  const remote = {
    session: { currentUser: jest.fn(() => ({ uid: 'jo' })) },
    users: { listFavourites: jest.fn(), listVisitedWithDates: jest.fn() },
    refuges: { getById: jest.fn().mockResolvedValue({ id: 'a', name: 'Del servidor' }) },
    experiences: { listByRefuge: jest.fn().mockResolvedValue([]) },
    doubts: { listByRefuge: jest.fn().mockResolvedValue([]) },
    media: { listByRefuge: jest.fn().mockResolvedValue([]) },
    offlineMap: { listRefuges: jest.fn().mockResolvedValue([{ id: 'z', name: 'De la zona' }]) },
  };
  return { remote, saved, repositories: withDownloads(remote as any, store) };
}
const copy = { refuge: { id: 'a', name: 'De la còpia' }, experiences: [{ id: 'e' }], doubts: [{ id: 'd' }], media: [], savedAt: '2026-12-20T10:00:00Z' } as unknown as RefugeCopy;

beforeEach(async () => { connected(true); await AsyncStorage.clear(); });

it('desa el refugi amb les deu fotos més noves i cap vídeo', async () => {
  const { remote, saved, repositories } = setUp();
  const photos = Array.from({ length: 14 }, (_, day) => photo(`f${day}`, `2026-01-${String(day + 1).padStart(2, '0')}`));
  remote.media.listByRefuge.mockResolvedValue([photo('film', '2026-12-01', 'video'), ...photos]);
  await repositories.downloads.save('a');
  const keys = saved.get('a')!.media.map((item) => item.key);
  expect(keys).toHaveLength(COPY_PHOTOS);
  expect(keys[0]).toBe('f13');
  expect(keys).not.toContain('film');
});

it('si el refugi no arriba, no en queda cap còpia a mitges', async () => {
  const { remote, saved, repositories } = setUp();
  remote.refuges.getById.mockResolvedValue(null);
  await expect(repositories.downloads.save('a')).rejects.toBeTruthy();
  expect(saved.size).toBe(0);
});

it('amb connexió mana el servidor, encara que hi hagi còpia', async () => {
  const { repositories } = setUp(copy);
  expect((await repositories.refuges.getById('a'))!.name).toBe('Del servidor');
});

it('sense connexió surt la còpia i no es demana res', async () => {
  connected(false);
  const { remote, repositories } = setUp(copy);
  expect((await repositories.refuges.getById('a'))!.name).toBe('De la còpia');
  expect(await repositories.experiences.listByRefuge('a')).toEqual([{ id: 'e' }]);
  expect(await repositories.doubts.listByRefuge('a')).toEqual([{ id: 'd' }]);
  expect(remote.refuges.getById).not.toHaveBeenCalled();
});

it('si el servidor falla o no contesta, també surt la còpia', async () => {
  const { remote, repositories } = setUp(copy);
  remote.experiences.listByRefuge.mockRejectedValue(new Error('500'));
  expect(await repositories.experiences.listByRefuge('a')).toEqual([{ id: 'e' }]);
  jest.useFakeTimers();
  remote.doubts.listByRefuge.mockReturnValue(new Promise(() => undefined));
  const answer = repositories.doubts.listByRefuge('a');
  await jest.advanceTimersByTimeAsync(8000);
  expect(await answer).toEqual([{ id: 'd' }]);
  jest.useRealTimers();
});

it('sense connexió ni còpia, surt el que porta la zona del mapa baixada', async () => {
  connected(false);
  const { remote, repositories } = setUp();
  remote.refuges.getById.mockResolvedValue(null as any);
  expect((await repositories.refuges.getById('z'))!.name).toBe('De la zona');
});

it('les llistes de Desats surten del telèfon sense connexió o si falla el servidor, i amb connexió mana ell', async () => {
  const { remote, repositories } = setUp();
  const [old, fresh] = ['vell', 'nou'].map((id) => [{ refuge: { id, name: id }, visited_on: '2026-08-01' }] as any);
  remote.users.listVisitedWithDates.mockRejectedValue(new Error('500'));
  await expect(repositories.users.listVisitedWithDates('jo')).rejects.toBeTruthy();
  await keepList('visited', 'jo', old);
  expect(await repositories.users.listVisitedWithDates('jo')).toEqual(old);
  await expect(repositories.users.listVisitedWithDates('altri')).rejects.toBeTruthy();
  remote.users.listVisitedWithDates.mockClear().mockResolvedValue(fresh);
  expect(await repositories.users.listVisitedWithDates('jo')).toEqual(fresh);
  connected(false);
  remote.users.listVisitedWithDates.mockClear();
  expect(await repositories.users.listVisitedWithDates('jo')).toEqual(old);
  expect(remote.users.listVisitedWithDates).not.toHaveBeenCalled();
});

it('un visitat o preferit sense baixar surt a la llista sense connexió i s\'hi pot entrar; en tancar la sessió, no', async () => {
  connected(false);
  const { remote, repositories } = setUp();
  remote.refuges.getById.mockResolvedValue(null as any);
  await keepList('visited', 'jo', [{ refuge: { id: 'v', name: 'Visitat' }, visited_on: null }] as any);
  await keepList('favourites', 'jo', [{ id: 'f', name: 'Preferit' }, { id: 'v', name: 'Visitat' }] as any);
  expect((await repositories.offlineMap.listRefuges()).map(({ id }) => id).sort()).toEqual(['f', 'v', 'z']);
  expect((await repositories.refuges.getById('v'))!.name).toBe('Visitat');
  await forgetProfile();
  expect((await repositories.offlineMap.listRefuges()).map(({ id }) => id)).toEqual(['z']);
});

it('un refugi sense baixar falla sense connexió, i no es queda carregant per sempre', async () => {
  connected(false);
  const { remote, repositories } = setUp();
  remote.refuges.getById.mockResolvedValue(null);
  await expect(repositories.refuges.getById('a')).rejects.toMatchObject({ code: 'network' });
  connected(true);
  expect(await repositories.refuges.getById('a')).toBeNull();
});

it('les fotos de la còpia surten del telèfon, i les que no s\'han pogut baixar no hi són', () => {
  const [kept, lost] = [photo('bona', '2026-01-01'), photo('perduda', '2026-01-02')];
  const whole = { ...copy, refuge: { ...copy.refuge, images_metadata: [lost, kept] }, media: [kept, lost], experiences: [{ id: 'e', images_metadata: [kept, lost] }] } as unknown as RefugeCopy;
  const local = withPhotos(whole, ({ key }) => (key === 'bona' ? 'file://bona.jpg' : null));
  const expected = [expect.objectContaining({ key: 'bona', url: 'file://bona.jpg', thumb_url: null })];
  expect(local.media).toEqual(expected);
  expect(local.refuge.images_metadata).toEqual(expected);
  expect(local.experiences[0].images_metadata).toEqual(expected);
});

describe('Baixar una zona', () => {
  const coord = { lat: 42.5, long: 1.6 };
  const zone = () => {
    const parts = setUp({ ...copy, refuge: { ...copy.refuge, id: 'sol', coord } } as RefugeCopy);
    let map = false;
    const offlineMap = {
      ...parts.remote.offlineMap,
      download: jest.fn(async () => { map = true; return true; }),
      status: jest.fn(async () => (map ? { andorra: { progress: 1, isComplete: true, downloadedAt: null, sizeMb: 20 } } : {})),
      remove: jest.fn(async () => { map = false; }),
      listRefuges: jest.fn().mockResolvedValue([{ id: 'sol', coord }, { id: 'a', coord }, { id: 'b', coord }, { id: 'lluny', coord: { lat: 42.8, long: 0.1 } }]),
    };
    parts.remote.refuges.getById.mockImplementation(async (id: string) => ({ id, name: id, coord }));
    parts.remote.media.listByRefuge.mockResolvedValue(Array.from({ length: 9 }, (_, day) => photo(`f${day}`, `2026-01-0${day + 1}`)));
    return { ...parts, offlineMap, repositories: withDownloadsOf(parts, offlineMap) };
  };
  const withDownloadsOf = ({ remote, saved }: ReturnType<typeof setUp>, offlineMap: object) => withDownloads({ ...remote, offlineMap } as any, {
    isAvailable: true, readAll: async () => [...saved.values()], read: async (id) => saved.get(id) ?? null,
    write: async (next) => { saved.set(next.refuge.id, next); }, remove: async (id) => { saved.delete(id); }, sizeMb: async (ids) => ids.length * 3,
  });
  const go = (repositories: ReturnType<typeof withDownloads>, signal = new AbortController().signal, onProgress = jest.fn()) => repositories.offlineMap.download('andorra', onProgress, signal);

  it('desa la fitxa de cada refugi de la zona amb cinc fotos, i no toca els baixats un per un', async () => {
    const { saved, repositories } = zone();
    const onProgress = jest.fn();
    expect(await go(repositories, undefined, onProgress)).toBe(true);
    expect([...saved.keys()].sort()).toEqual(['a', 'b', 'sol']);
    expect(saved.get('a')).toMatchObject({ zoneId: 'andorra' });
    expect(saved.get('a')!.media).toHaveLength(ZONE_PHOTOS);
    expect(saved.get('sol')!.zoneId).toBeUndefined();
    expect(onProgress).toHaveBeenLastCalledWith(1);
    expect((await repositories.offlineMap.status()).andorra).toMatchObject({ progress: 1, needsRefuges: false, sizeMb: 26 });
  });

  it('posar al dia un refugi de la zona no li dona les fotos d\'un de baixat tot sol', async () => {
    const { saved, repositories } = zone();
    await go(repositories);
    await repositories.downloads.save('a');
    expect(saved.get('a')).toMatchObject({ zoneId: 'andorra' });
    expect(saved.get('a')!.media).toHaveLength(ZONE_PHOTOS);
  });

  it('si falla algun refugi, el mapa hi és però diu que en falta informació, i en continuar només demana el que falta', async () => {
    const { remote, repositories } = zone();
    remote.doubts.listByRefuge.mockImplementation(async (id: string) => { if (id === 'b') throw new Error('500'); return []; });
    expect(await go(repositories)).toBe(false);
    const { progress, needsRefuges, isComplete } = (await repositories.offlineMap.status()).andorra;
    expect({ needsRefuges, isComplete }).toEqual({ needsRefuges: true, isComplete: true });
    expect(progress).toBeCloseTo(0.8);
    remote.doubts.listByRefuge.mockResolvedValue([]);
    remote.refuges.getById.mockClear();
    expect(await go(repositories)).toBe(true);
    expect(remote.refuges.getById.mock.calls).toEqual([['b']]);
  });

  it('aturada no baixa cap refugi, i una zona que només tenia el mapa ho diu', async () => {
    const { saved, repositories } = zone();
    const stopped = new AbortController();
    stopped.abort();
    expect(await go(repositories, stopped.signal)).toBe(false);
    expect([...saved.keys()]).toEqual(['sol']);
    expect((await repositories.offlineMap.status()).andorra).toMatchObject({ needsRefuges: true, progress: 0.4 });
  });

  it('en treure la zona se\'n van els seus refugis, i no els baixats un per un', async () => {
    const { saved, repositories, offlineMap } = zone();
    await go(repositories);
    await repositories.offlineMap.remove('andorra');
    expect([...saved.keys()]).toEqual(['sol']);
    expect(offlineMap.remove).toHaveBeenCalledWith('andorra');
    expect(await repositories.offlineMap.status()).toEqual({});
  });
});
