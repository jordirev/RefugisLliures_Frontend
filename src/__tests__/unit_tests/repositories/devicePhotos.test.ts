import { devicePhotos } from '../../../repositories/http/devicePhotos';

/** Un disc de mentida: camí → existeix. */
const mockDisk = new Set<string>();
let mockRoom = Infinity;
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-file-system', () => {
  const join = (parts: any[]) => parts.map((part) => part.uri ?? part).join('/');
  class File {
    uri: string;
    constructor(...parts: any[]) { this.uri = join(parts); }
    get exists() { return mockDisk.has(this.uri); }
    async copy(to: File) {
      if (mockDisk.size >= mockRoom) throw new Error('ENOSPC');
      mockDisk.add(to.uri);
    }
    delete() { mockDisk.delete(this.uri); }
  }
  class Directory {
    uri: string;
    exists = true;
    constructor(...parts: any[]) { this.uri = join(parts); }
    create() {}
    list() { return [...mockDisk].filter((uri) => uri.startsWith(this.uri)).map((uri) => new File(uri)); }
  }
  return { File, Directory, Paths: { document: { uri: 'documents' } } };
});

const file = (name: string) => ({ uri: `cache/${name}`, contentType: 'image/webp', size: 1, mediaType: 'image' as const });
const waiting = () => [...mockDisk].filter((uri) => uri.startsWith('documents/'));

describe('Fitxers que esperen connexió', () => {
  beforeEach(() => { mockDisk.clear(); ['a.webp', 'b.webp'].forEach((name) => mockDisk.add(`cache/${name}`)); mockRoom = Infinity; });

  it('es copien fora de la memòria cau, cadascun amb el seu nom, i es poden esborrar', async () => {
    const kept = await devicePhotos.keep([file('a.webp'), file('b.webp')]);
    expect(waiting()).toEqual(kept.map(({ uri }) => uri));
    expect(new Set(kept.map(({ uri }) => uri)).size).toBe(2);
    devicePhotos.release([kept[0]]);
    expect(waiting()).toEqual([kept[1].uri]);
  });

  it('si no hi caben tots, no en queda cap a mitges', async () => {
    mockRoom = 3;
    await expect(devicePhotos.keep([file('a.webp'), file('b.webp')])).rejects.toMatchObject({ code: 'no_space' });
    expect(waiting()).toEqual([]);
  });

  it('la neteja només esborra els que ja no espera ningú', async () => {
    const [first] = await devicePhotos.keep([file('a.webp'), file('b.webp')]);
    devicePhotos.sweep([first]);
    expect(waiting()).toEqual([first.uri]);
  });
});
