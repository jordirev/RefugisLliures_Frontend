/** Els fitxers d'un refugi baixat: què queda al telèfon quan una baixada va bé i quan es talla. */
const mockDisk = new Map<string, string>();
const mockFails = new Set<string>();
jest.mock('expo-file-system', () => {
  const join = (parts: any[]) => parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: any[]) { this.uri = join(parts); }
    get name() { return this.uri.split('/').pop()!; }
    get exists() { return mockDisk.has(this.uri); }
    text = async () => mockDisk.get(this.uri)!;
    write = async (text: string) => { mockDisk.set(this.uri, text); };
    delete = () => { mockDisk.delete(this.uri); };
    move = async (to: File) => { mockDisk.set(to.uri, mockDisk.get(this.uri)!); mockDisk.delete(this.uri); };
    // Com a Android: el que ha arribat abans del tall es queda al disc
    static downloadFileAsync = jest.fn(async (url: string, to: File) => {
      mockDisk.set(to.uri, mockFails.has(url) ? 'mig' : url);
      if (mockFails.has(url)) throw new Error('tallat');
    });
  }
  class Directory {
    uri: string;
    constructor(...parts: any[]) { this.uri = join(parts); }
    create = () => undefined;
    list = () => [...mockDisk.keys()].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => new File(uri));
  }
  return { File, Directory, Paths: { document: { uri: 'doc' } } };
});
import { File } from 'expo-file-system';
import { deviceCopies } from '../../../repositories/http/deviceCopies';
import type { RefugeCopy } from '../../../repositories';

const photo = { key: 'fotos/a.jpg', url: 'https://r2/a.jpg', thumb_url: 'https://r2/a-t.webp', uploaded_at: '2026-01-01', creator_uid: 'u', media_type: 'image' };
const video = { key: 'fotos/b.mp4', url: 'https://r2/b.mp4', thumb_url: 'https://r2/b-t.webp', uploaded_at: '2026-01-02', creator_uid: 'u', media_type: 'video' };
const copy = { refuge: { id: 'r1', name: 'R' }, experiences: [], doubts: [], media: [video, photo], savedAt: '2026-01-03' } as unknown as RefugeCopy;
const names = () => [...mockDisk.keys()].map((uri) => uri.split('/').pop()).sort();
beforeEach(() => { mockDisk.clear(); mockFails.clear(); jest.mocked(File.downloadFileAsync).mockClear(); });

it('desa les fotos i els vídeos, i dels vídeos també la miniatura', async () => {
  await deviceCopies.write(copy);
  expect(names()).toEqual(['fotos_a.jpg', 'fotos_b.mp4', 'fotos_b.mp4.thumb', 'refuge.json']);
  expect((await deviceCopies.read('r1'))!.media).toEqual([
    expect.objectContaining({ key: 'fotos/b.mp4', url: 'doc/refugis-baixats/r1/fotos_b.mp4', thumb_url: 'doc/refugis-baixats/r1/fotos_b.mp4.thumb' }),
    expect.objectContaining({ key: 'fotos/a.jpg', url: 'doc/refugis-baixats/r1/fotos_a.jpg', thumb_url: null }),
  ]);
});

it('un vídeo tallat a mitges no surt, i en posar-lo al dia només es baixa el que faltava', async () => {
  mockFails.add(video.url);
  await deviceCopies.write(copy);
  expect((await deviceCopies.read('r1'))!.media.map(({ key }) => key)).toEqual(['fotos/a.jpg']);
  expect(names().some((name) => name!.endsWith('.part'))).toBe(false);
  mockFails.clear();
  jest.mocked(File.downloadFileAsync).mockClear();
  await deviceCopies.write(copy);
  expect(jest.mocked(File.downloadFileAsync).mock.calls.map(([url]) => url)).toEqual([video.url]);
  expect((await deviceCopies.read('r1'))!.media).toHaveLength(2);
});
