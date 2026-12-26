/** Refugis baixats: què s'hi desa, i quan surt la còpia en comptes del servidor. */
import NetInfo from '@react-native-community/netinfo';
import { withDownloads, withPhotos, COPY_PHOTOS, type CopyStore } from '../../../repositories/downloads';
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
  };
  const remote = {
    refuges: { getById: jest.fn().mockResolvedValue({ id: 'a', name: 'Del servidor' }) },
    experiences: { listByRefuge: jest.fn().mockResolvedValue([]) },
    doubts: { listByRefuge: jest.fn().mockResolvedValue([]) },
    media: { listByRefuge: jest.fn().mockResolvedValue([]) },
    offlineMap: { listRefuges: jest.fn().mockResolvedValue([{ id: 'z', name: 'De la zona' }]) },
  };
  return { remote, saved, repositories: withDownloads(remote as any, store) };
}
const copy = { refuge: { id: 'a', name: 'De la còpia' }, experiences: [{ id: 'e' }], doubts: [{ id: 'd' }], media: [], savedAt: '2026-12-20T10:00:00Z' } as unknown as RefugeCopy;

beforeEach(() => connected(true));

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
