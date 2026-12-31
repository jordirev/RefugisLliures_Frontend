import { Paths } from 'expo-file-system';
import { devicePhotos } from '../../../repositories/http/devicePhotos';
import { MediaUploadService } from '../../../services/MediaUploadService';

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
    list() {
      const paths = [...mockDisk].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => uri.slice(this.uri.length + 1));
      return [...new Set(paths.map((path) => path.split('/')[0]))].map((name) => (paths.includes(name) ? new File(this, name) : new Directory(this, name)));
    }
    delete() { [...mockDisk].filter((uri) => uri.startsWith(`${this.uri}/`)).forEach((uri) => mockDisk.delete(uri)); }
  }
  return { File, Directory, Paths: { document: { uri: 'documents' }, cache: new Directory('cache') } };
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

describe('Còpies del que es tria a la galeria', () => {
  const original = { uri: 'file:///cache/ImagePicker/1.jpg' };
  const prepare = jest.spyOn(MediaUploadService, 'prepareAsset');
  beforeEach(() => { mockDisk.clear(); mockDisk.add(original.uri); });
  afterAll(() => prepare.mockRestore());

  it("l'original, que pot dir on es va fer la foto, s'esborra un cop comprimit", async () => {
    prepare.mockImplementation(async () => { mockDisk.add('cache/ImageManipulator/1.webp'); return file('ImageManipulator/1.webp'); });
    await expect(devicePhotos.prepare(original, { avatar: false })).resolves.toMatchObject({ uri: 'cache/ImageManipulator/1.webp' });
    expect([...mockDisk]).toEqual(['cache/ImageManipulator/1.webp']);
  });

  it("si no s'accepta, se'n fa la miniatura abans d'esborrar-lo, i s'esborra encara que no se'n pugui fer cap", async () => {
    const previewOf = jest.spyOn(MediaUploadService, 'previewOf');
    prepare.mockRejectedValue(new Error('invalid_type'));
    await expect(devicePhotos.prepare(original, { avatar: false })).rejects.toThrow('invalid_type');
    previewOf.mockImplementationOnce(async () => (mockDisk.has(original.uri) ? 'file:///cache/ImageManipulator/petita.webp' : undefined));
    await expect(devicePhotos.discard(original)).resolves.toBe('file:///cache/ImageManipulator/petita.webp');
    expect(mockDisk.size).toBe(0);
    mockDisk.add(original.uri);
    previewOf.mockResolvedValueOnce(undefined);
    await expect(devicePhotos.discard(original)).resolves.toBeUndefined();
    expect(mockDisk.size).toBe(0);
    previewOf.mockRestore();
  });

  it("no s'esborra si és el fitxer que s'ha de pujar, ni si és fora de la còpia del selector", async () => {
    prepare.mockResolvedValue({ ...file('x'), uri: original.uri });
    await devicePhotos.prepare(original, { avatar: false });
    const own = { uri: 'file:///DCIM/Camera/1.jpg' };
    mockDisk.add(own.uri);
    prepare.mockResolvedValue(file('x'));
    await devicePhotos.prepare(own, { avatar: false });
    expect([...mockDisk]).toEqual([original.uri, own.uri]);
  });

  it('la neteja treu fotos i vídeos temporals, i deixa el que espera connexió i la resta de la memòria cau', () => {
    const others = ['documents/per-enviar/1.webp', 'documents/per-enviar/2.mp4', 'cache/image_cache/avatar.jpg', 'cache/ExpoVideoCache/a.mp4', 'cache/font.ttf'];
    [...others, 'cache/ImagePicker/2.mp4', 'cache/ImageManipulator/2.webp', 'cache/thumbnails/portada.jpeg', 'cache/0a1b.mp4'].forEach((uri) => mockDisk.add(uri));
    mockDisk.delete(original.uri);
    devicePhotos.clearPicked();
    expect([...mockDisk]).toEqual(others);
  });
  it("si no es pot netejar, l'app s'obre igual", () => {
    const list = jest.spyOn(Paths.cache, 'list').mockImplementation(() => { throw new Error('EACCES'); });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(() => devicePhotos.clearPicked()).not.toThrow();
    list.mockRestore();
    warn.mockRestore();
  });
});
