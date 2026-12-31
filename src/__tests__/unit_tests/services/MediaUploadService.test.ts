import { API_BASE_URL } from '../../../config/api';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import {
  MediaUploadService,
  MediaUploadError,
  getExtension,
  IMAGE_MAX_LONG_EDGE,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from '../../../services/MediaUploadService';
import { apiPost } from '../../../services/apiClient';

jest.mock('../../../services/apiClient', () => ({
  apiPost: jest.fn(),
}));

let mockFileInfo = { exists: true, size: 300 * 1024 };
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    uri,
    get exists() {
      return mockFileInfo.exists;
    },
    get size() {
      return mockFileInfo.size;
    },
  })),
}));

const compressor = require('react-native-compressor');
const mockedApiPost = apiPost as jest.Mock;

const jsonResponse = (status: number, body: any) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

let mockContext: any;
let mockSaveAsync: jest.Mock;

describe('MediaUploadService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFileInfo = { exists: true, size: 300 * 1024 };
    (ImageManipulator.ImageManipulator.manipulate as jest.Mock).mockImplementation((uri: string) => {
      mockSaveAsync = jest.fn().mockResolvedValue({ uri: `${uri}.webp`, width: 2048, height: 1536 });
      mockContext = {
        resize: jest.fn(() => mockContext),
        renderAsync: jest.fn().mockResolvedValue({ saveAsync: mockSaveAsync }),
      };
      return mockContext;
    });
    compressor.Video.compress.mockImplementation((uri: string) => Promise.resolve(`${uri}.compressed.mp4`));
  });

  describe('getExtension', () => {
    it('extreu l\'extensió ignorant la query i majúscules', () => {
      expect(getExtension('file:///a/b/IMG_0001.JPG')).toBe('jpg');
      expect(getExtension('https://x/y/video.MOV?sig=1')).toBe('mov');
      expect(getExtension('file:///a/b/sense-extensio')).toBeNull();
      expect(getExtension(null)).toBeNull();
    });
  });

  describe('validateAsset (llista blanca)', () => {
    it.each([
      [{ uri: 'file:///a.jpg', mimeType: 'image/jpeg' }, 'image', 'image/jpeg'],
      [{ uri: 'file:///a.jpeg', mimeType: 'image/jpg' }, 'image', 'image/jpeg'],
      [{ uri: 'file:///a.png', mimeType: 'image/png' }, 'image', 'image/png'],
      [{ uri: 'file:///a.webp', mimeType: 'image/webp' }, 'image', 'image/webp'],
      [{ uri: 'file:///a.heic', mimeType: 'image/heic' }, 'image', 'image/heic'],
      [{ uri: 'file:///a.heif' }, 'image', 'image/heif'],
      [{ uri: 'file:///a.mp4', mimeType: 'video/mp4' }, 'video', 'video/mp4'],
      [{ uri: 'file:///a.mov', mimeType: 'video/quicktime' }, 'video', 'video/quicktime'],
      [{ uri: 'file:///a.webm' }, 'video', 'video/webm'],
      [{ uri: 'content://media/123', mimeType: 'image/jpeg', fileName: 'foto.jpg' }, 'image', 'image/jpeg'],
    ])('accepta %o', (asset, mediaType, contentType) => {
      expect(MediaUploadService.validateAsset(asset as any)).toEqual({ ok: true, mediaType, contentType });
    });

    it.each([
      [{ uri: 'file:///a.gif', mimeType: 'image/gif' }],
      [{ uri: 'file:///a.pdf', mimeType: 'application/pdf' }],
      [{ uri: 'file:///a.avi', mimeType: 'video/x-msvideo' }],
      [{ uri: 'file:///a.svg', mimeType: 'image/svg+xml' }],
      [{ uri: 'file:///a.exe' }],
      [{ uri: 'file:///sense-extensio' }],
      [{ uri: 'file:///a.jpg', mimeType: 'application/octet-stream' }],
      [{ uri: 'file:///a.gif', mimeType: 'image/jpeg' }],
      [{ uri: 'file:///a.mp4', mimeType: 'image/jpeg' }],
      [{ uri: 'file:///a.jpg', mimeType: 'video/mp4' }],
    ])('rebutja %o', (asset) => {
      expect(MediaUploadService.validateAsset(asset as any)).toEqual({ ok: false, reason: 'invalid_type' });
    });

    it('avatar (imagesOnly) rebutja vídeos', () => {
      expect(
        MediaUploadService.validateAsset({ uri: 'file:///a.mp4', mimeType: 'video/mp4' }, { imagesOnly: true })
      ).toEqual({ ok: false, reason: 'invalid_type' });
    });
  });

  describe('compressió', () => {
    it('redimensiona les imatges grans a 2048 px de costat llarg i les recodifica a WebP', async () => {
      const file = await MediaUploadService.prepareAsset({
        uri: 'file:///big.jpg',
        mimeType: 'image/jpeg',
        width: 4000,
        height: 3000,
      });

      expect(ImageManipulator.ImageManipulator.manipulate).toHaveBeenCalledWith('file:///big.jpg');
      expect(mockContext.resize).toHaveBeenCalledWith({ width: IMAGE_MAX_LONG_EDGE });
      expect(mockSaveAsync).toHaveBeenCalledWith({ compress: 0.8, format: 'webp' });
      expect(file).toEqual(
        expect.objectContaining({ uri: 'file:///big.jpg.webp', contentType: 'image/webp', mediaType: 'image', size: 300 * 1024 })
      );
    });

    it('la data en què es va fer la foto sobreviu a la compressió', async () => {
      const asset = { uri: 'file:///a.jpg', mimeType: 'image/jpeg', width: 800, height: 600, fileSize: 1000, takenAt: '2024-07-14T18:03:11' };
      expect(await MediaUploadService.prepareAsset(asset)).toEqual(expect.objectContaining({ contentType: 'image/webp', takenAt: '2024-07-14T18:03:11' }));
    });

    it('redimensiona per alçada si la foto és vertical', async () => {
      await MediaUploadService.prepareAsset({ uri: 'file:///v.jpg', mimeType: 'image/jpeg', width: 3000, height: 4000 });
      expect(mockContext.resize).toHaveBeenCalledTimes(1);
      expect(mockContext.resize).toHaveBeenCalledWith({ height: IMAGE_MAX_LONG_EDGE });
    });

    it('no redimensiona les imatges petites però sí les recodifica', async () => {
      await MediaUploadService.prepareAsset({ uri: 'file:///s.png', mimeType: 'image/png', width: 800, height: 600 });
      expect(mockContext.resize).not.toHaveBeenCalled();
      expect(mockSaveAsync).toHaveBeenCalled();
    });

    it('rebutja una imatge > 15 MB després de comprimir', async () => {
      mockFileInfo = { exists: true, size: MAX_IMAGE_BYTES + 1 };
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///x.jpg', mimeType: 'image/jpeg', width: 100, height: 100 })
      ).rejects.toMatchObject({ code: 'too_large' });
    });

    it('comprimeix els vídeos a MP4', async () => {
      const file = await MediaUploadService.prepareAsset({
        uri: 'file:///clip.mov',
        mimeType: 'video/quicktime',
        duration: 30000,
      });
      expect(compressor.Video.compress).toHaveBeenCalledWith('file:///clip.mov', { compressionMethod: 'auto', maxSize: 1280 });
      expect(file).toEqual(
        expect.objectContaining({ uri: 'file:///clip.mov.compressed.mp4', contentType: 'video/mp4', mediaType: 'video' })
      );
    });

    it('la portada surt del vídeo que es pujarà', async () => {
      const file = await MediaUploadService.prepareAsset({ uri: 'file:///clip.mov', mimeType: 'video/quicktime', duration: 30000 });
      expect(compressor.createVideoThumbnail).toHaveBeenCalledWith('file:///clip.mov.compressed.mp4');
      expect(file.poster).toBe('file:///thumbnails/portada.jpeg');
    });

    it('si no se\'n pot treure la portada, el vídeo es pot pujar igual', async () => {
      compressor.createVideoThumbnail.mockRejectedValueOnce(new Error('cap fotograma'));
      const file = await MediaUploadService.prepareAsset({ uri: 'file:///clip.mov', mimeType: 'video/quicktime', duration: 30000 });
      expect(file).toMatchObject({ uri: 'file:///clip.mov.compressed.mp4', mediaType: 'video' });
      expect(file.poster).toBeUndefined();
    });

    it('rebutja vídeos de més de 60 s sense comprimir-los', async () => {
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///long.mp4', mimeType: 'video/mp4', duration: 61000 })
      ).rejects.toMatchObject({ code: 'too_long' });
      expect(compressor.Video.compress).not.toHaveBeenCalled();
    });

    it('usa la durada de les metadades si el picker no la dona', async () => {
      compressor.getVideoMetaData.mockResolvedValueOnce({ duration: 90 });
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///long.mp4', mimeType: 'video/mp4' })
      ).rejects.toMatchObject({ code: 'too_long' });
    });

    it('rebutja vídeos > 50 MB després de comprimir', async () => {
      mockFileInfo = { exists: true, size: MAX_VIDEO_BYTES + 1 };
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///big.mp4', mimeType: 'video/mp4', duration: 10000 })
      ).rejects.toMatchObject({ code: 'too_large' });
    });

    it('si no es pot comprimir no puja l\'original, que pot dur la ubicació', async () => {
      (ImageManipulator.ImageManipulator.manipulate as jest.Mock).mockImplementationOnce(() => { throw new Error('format'); });
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///x.jpg', mimeType: 'image/jpeg', width: 100, height: 100 })
      ).rejects.toMatchObject({ code: 'compression_failed' });
      compressor.Video.compress.mockRejectedValueOnce(new Error('còdec'));
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///clip.mov', mimeType: 'video/quicktime', duration: 10000 })
      ).rejects.toMatchObject({ code: 'compression_failed' });
    });

    it('rebutja tipus no permesos sense comprimir ni enviar res', async () => {
      await expect(
        MediaUploadService.prepareAsset({ uri: 'file:///doc.pdf', mimeType: 'application/pdf' })
      ).rejects.toBeInstanceOf(MediaUploadError);
      expect(ImageManipulator.ImageManipulator.manipulate).not.toHaveBeenCalled();
      expect(mockedApiPost).not.toHaveBeenCalled();
    });
  });

  describe('previewOf (el que no s\'enviarà)', () => {
    it('una foto surt en petit, i una que no es pot obrir, sense miniatura', async () => {
      const compress = jest.spyOn(MediaUploadService, 'compressImage').mockResolvedValueOnce({ uri: 'file:///petita.webp', contentType: 'image/webp', size: 1, mediaType: 'image' });
      await expect(MediaUploadService.previewOf({ uri: 'file:///a.gif', type: 'image' })).resolves.toBe('file:///petita.webp');
      expect(compress.mock.calls[0][1]).toBeLessThan(1000);
      compress.mockRejectedValueOnce(new Error('corrupte'));
      await expect(MediaUploadService.previewOf({ uri: 'file:///b.jpg' })).resolves.toBeUndefined();
      compress.mockRestore();
    });
  });

  describe('createUploadIntents', () => {
    const body = {
      target: 'refuge' as const,
      refuge_id: 'r1',
      rights_confirmed: true as const,
      files: [{ content_type: 'image/webp', size: 100 }],
    };

    it('fa POST a /api/media/upload-intents/ amb el cos del contracte', async () => {
      const uploads = [{ upload_id: 'u1', put_url: 'https://r2/put', headers: { 'Content-Type': 'image/webp' }, expires_in: 600 }];
      mockedApiPost.mockResolvedValue(jsonResponse(201, { uploads }));

      const result = await MediaUploadService.createUploadIntents(body);

      expect(mockedApiPost).toHaveBeenCalledWith(
        `${API_BASE_URL}/media/upload-intents/`,
        body,
        expect.anything()
      );
      expect(result).toEqual(uploads);
    });

    it.each([
      [{ error: 'age_not_confirmed' }, 'age_not_confirmed'],
      [{ code: 'user_blocked', message: 'Compte bloquejat' }, 'user_blocked'],
      [{ detail: 'not_owner' }, 'not_owner'],
      [{ error: 'not_participant', code: 'not_participant' }, 'not_participant'],
    ])('tradueix el 403 %o al codi %s', async (respBody, code) => {
      mockedApiPost.mockResolvedValue(jsonResponse(403, respBody));
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({ code, status: 403 });
    });

    it('429 → too_many_pending_uploads, sense reintents automàtics', async () => {
      mockedApiPost.mockResolvedValue(
        jsonResponse(429, { error: 'too_many_pending_uploads', code: 'too_many_pending_uploads', message: 'Massa pujades' })
      );
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({
        code: 'too_many_pending_uploads',
        status: 429,
        message: 'Massa pujades',
      });
      expect(mockedApiPost).toHaveBeenCalledTimes(1);
    });

    it('429 sense cos reconeixible també dóna too_many_pending_uploads', async () => {
      mockedApiPost.mockResolvedValue(jsonResponse(429, {}));
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({
        code: 'too_many_pending_uploads',
        status: 429,
      });
    });

    it('409 d\'una reforma que encara no s\'ha acabat', async () => {
      mockedApiPost.mockResolvedValue(jsonResponse(409, { error: 'renovation_not_finished', code: 'renovation_not_finished', message: 'Encara no' }));
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({ code: 'renovation_not_finished', status: 409 });
    });

    it('404 → not_found i 400 → validation', async () => {
      mockedApiPost.mockResolvedValueOnce(jsonResponse(404, { error: 'Refugi no trobat' }));
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({ code: 'not_found' });
      mockedApiPost.mockResolvedValueOnce(jsonResponse(400, { error: 'invalid' }));
      await expect(MediaUploadService.createUploadIntents(body)).rejects.toMatchObject({ code: 'validation' });
    });

    it('rebutja més de 10 fitxers sense cridar el backend', async () => {
      const many = { ...body, files: Array.from({ length: 11 }, () => ({ content_type: 'image/webp', size: 1 })) };
      await expect(MediaUploadService.createUploadIntents(many)).rejects.toMatchObject({ code: 'too_many_files' });
      expect(mockedApiPost).not.toHaveBeenCalled();
    });
  });

  describe('confirmUploads', () => {
    it('retorna uploaded i failed', async () => {
      mockedApiPost.mockResolvedValue(
        jsonResponse(200, { uploaded: [{ key: 'k' }], failed: [{ upload_id: 'u2', reason: 'invalid_type' }] })
      );
      const result = await MediaUploadService.confirmUploads(['u1', 'u2']);
      expect(mockedApiPost).toHaveBeenCalledWith(
        `${API_BASE_URL}/media/upload-intents/confirm/`,
        { upload_ids: ['u1', 'u2'] },
        expect.anything()
      );
      expect(result.failed).toEqual([{ upload_id: 'u2', reason: 'invalid_type' }]);
    });
  });

  describe('uploadFiles (flux complet)', () => {
    const files = [
      { uri: 'file:///a.webp', contentType: 'image/webp', size: 100, mediaType: 'image' as const },
      { uri: 'file:///b.mp4', contentType: 'video/mp4', size: 300, mediaType: 'video' as const },
    ];

    it('una foto de reforma porta la reforma i el refugi', async () => {
      mockedApiPost.mockRejectedValueOnce(new Error('prou'));
      await expect(MediaUploadService.uploadFiles({ target: 'renovation', refugeId: 'r1', renovationId: 'reno', files })).rejects.toThrow();
      expect(mockedApiPost.mock.calls.at(-1)![1]).toMatchObject({ target: 'renovation', refuge_id: 'r1', renovation_id: 'reno' });
    });

    it('envia la data de cada foto que en porta, però mai la de l’avatar', async () => {
      const dated = [{ ...files[0], takenAt: '2024-07-14T18:03:11' }, files[1]];
      for (const target of ['refuge', 'avatar'] as const) {
        mockedApiPost.mockRejectedValueOnce(new Error('prou'));
        await expect(MediaUploadService.uploadFiles({ target, refugeId: 'r1', files: dated })).rejects.toThrow();
      }
      const sent = mockedApiPost.mock.calls.slice(-2).map(([, body]) => (body as { files: unknown[] }).files);
      expect(sent[0]).toEqual([{ content_type: 'image/webp', size: 100, taken_at: '2024-07-14T18:03:11' }, { content_type: 'video/mp4', size: 300 }]);
      expect(sent[1]).toEqual([{ content_type: 'image/webp', size: 100 }, { content_type: 'video/mp4', size: 300 }]);
    });

    it('intents → PUT directe (sense Bearer) → confirm, i mapeja els MediaItem', async () => {
      mockedApiPost
        .mockResolvedValueOnce(
          jsonResponse(201, {
            uploads: [
              { upload_id: 'u1', put_url: 'https://r2/u1', headers: { 'Content-Type': 'image/webp' }, expires_in: 600 },
              { upload_id: 'u2', put_url: 'https://r2/u2', headers: { 'Content-Type': 'video/mp4' }, expires_in: 600 },
            ],
          })
        )
        .mockResolvedValueOnce(
          jsonResponse(200, {
            uploaded: [
              {
                key: 'refugis-lliures/r1/uuid.webp',
                url: 'https://r2/get',
                thumb_url: 'https://r2/thumb',
                media_type: 'image',
                width: 2048,
                height: 1536,
                blurhash: 'LKO2',
                creator_uid: 'me',
                uploaded_at: '2026-01-01T00:00:00Z',
                taken_at: null,
                experience_id: null,
              },
            ],
            failed: [{ upload_id: 'u2', reason: 'moderation_blocked' }],
          })
        );
      const onProgress = jest.fn();

      const result = await MediaUploadService.uploadFiles({ target: 'refuge', refugeId: 'r1', files, onProgress });

      expect(mockedApiPost.mock.calls[0][1]).toEqual({
        target: 'refuge',
        refuge_id: 'r1',
        rights_confirmed: true,
        files: [
          { content_type: 'image/webp', size: 100 },
          { content_type: 'video/mp4', size: 300 },
        ],
      });
      const uploadTaskCalls = (FileSystemLegacy.createUploadTask as jest.Mock).mock.calls;
      expect(uploadTaskCalls).toHaveLength(2);
      expect(uploadTaskCalls[0][0]).toBe('https://r2/u1');
      expect(uploadTaskCalls[0][1]).toBe('file:///a.webp');
      expect(uploadTaskCalls[0][2]).toEqual(
        expect.objectContaining({ httpMethod: 'PUT', headers: { 'Content-Type': 'image/webp' } })
      );
      expect(uploadTaskCalls[0][2].headers.Authorization).toBeUndefined();
      expect(mockedApiPost.mock.calls[1][1]).toEqual({ upload_ids: ['u2', 'u1'] });
      expect(result.uploaded[0]).toEqual(
        expect.objectContaining({ key: 'refugis-lliures/r1/uuid.webp', thumb_url: 'https://r2/thumb', blurhash: 'LKO2' })
      );
      expect(result.failed).toEqual([{ upload_id: 'u2', reason: 'moderation_blocked' }]);
      expect(onProgress).toHaveBeenLastCalledWith(1);
    });

    it('un PUT fallit no atura la resta i es retorna com a put_failed', async () => {
      (FileSystemLegacy.createUploadTask as jest.Mock)
        .mockImplementationOnce(() => ({ uploadAsync: jest.fn().mockResolvedValue({ status: 403 }) }))
        .mockImplementationOnce(() => ({ uploadAsync: jest.fn().mockResolvedValue({ status: 200 }) }));
      mockedApiPost
        .mockResolvedValueOnce(
          jsonResponse(201, {
            uploads: [
              { upload_id: 'u1', put_url: 'https://r2/u1', headers: {}, expires_in: 600 },
              { upload_id: 'u2', put_url: 'https://r2/u2', headers: {}, expires_in: 600 },
            ],
          })
        )
        .mockResolvedValueOnce(jsonResponse(200, { uploaded: [], failed: [] }));

      const result = await MediaUploadService.uploadFiles({ target: 'refuge', refugeId: 'r1', files });

      expect(mockedApiPost.mock.calls[1][1]).toEqual({ upload_ids: ['u2'] });
      expect(result.failed).toEqual([{ upload_id: 'u1', reason: 'put_failed' }]);
    });

    describe('Si la connexió cau', () => {
      const intents = (...ids: string[]) => jsonResponse(201, { uploads: ids.map((id) => ({ upload_id: id, put_url: `https://r2/${id}`, headers: {}, expires_in: 600 })) });
      const confirmed = (...keys: string[]) => jsonResponse(200, { uploaded: keys.map((key) => ({ key })), failed: [] });
      const noNetwork = () => Object.assign(new Error('Network request failed'), { code: 'network', status: 0 });
      const task = FileSystemLegacy.createUploadTask as jest.Mock;
      const upload = (id: string, list: any[]) => MediaUploadService.uploadFiles({ target: 'refuge', refugeId: id, files: list });

      it('a mitja pujada: publica el que ha arribat, no prova la resta i la torna; en tornar-hi no demana una altra URL', async () => {
        const [a, b] = files;
        const c = { ...a, uri: 'file:///c.webp' };
        task.mockImplementationOnce(() => ({ uploadAsync: jest.fn().mockResolvedValue({ status: 200 }) })).mockImplementationOnce(() => ({ uploadAsync: jest.fn().mockRejectedValue(new Error('timeout')) }));
        mockedApiPost.mockResolvedValueOnce(intents('u1', 'u2', 'u3')).mockResolvedValueOnce(confirmed('k1'));
        const first = await upload('tall', [a, b, c]);
        expect(task).toHaveBeenCalledTimes(2);
        expect(first).toMatchObject({ uploaded: [{ key: 'k1' }], unsent: [b, c], isCut: true });

        mockedApiPost.mockClear().mockResolvedValueOnce(confirmed('k2'));
        expect((await upload('tall', [b])).uploaded).toHaveLength(1);
        expect(mockedApiPost.mock.calls.map(([, sent]) => sent)).toEqual([{ upload_ids: ['u2'] }]);
      });

      it('en confirmar: no se sap si s\'ha publicat, i en tornar-hi només es confirma, sense tornar a pujar res', async () => {
        mockedApiPost.mockResolvedValueOnce(intents('u1')).mockRejectedValueOnce(noNetwork());
        const first = await upload('confirmar', [files[0]]);
        expect(first).toMatchObject({ uploaded: [], unsent: [{ uri: files[0].uri, uploadId: 'u1' }], isCut: true });
        task.mockClear();
        mockedApiPost.mockClear().mockResolvedValueOnce(confirmed('k1'));
        const second = await upload('confirmar', first.unsent!);
        expect(second.uploaded).toHaveLength(1);
        expect(second.unsent).toBeUndefined();
        expect(task).not.toHaveBeenCalled();
        expect(mockedApiPost.mock.calls.map(([, sent]) => sent)).toEqual([{ upload_ids: ['u1'] }]);
      });

      it('si el límit de peticions atura la confirmació, en tornar-hi només es confirma', async () => {
        mockedApiPost.mockResolvedValueOnce(intents('u1')).mockRejectedValueOnce(Object.assign(new Error('massa peticions'), { code: 'rate_limited', status: 429 }));
        const { uploaded, unsent, isCut } = await upload('limit', [files[0]]);
        expect(uploaded).toEqual([]);
        expect(unsent).toMatchObject([{ uri: files[0].uri, uploadId: 'u1' }]);
        expect(isCut).toBe(false);
      });

      it('si el servidor ja no troba el fitxer, s\'ha de tornar a pujar', async () => {
        mockedApiPost.mockResolvedValueOnce(jsonResponse(200, { uploaded: [], failed: [{ upload_id: 'vell', reason: 'missing_object' }] }));
        const { unsent, isCut } = await upload('caducat', [{ ...files[0], uploadId: 'vell' }]);
        expect(unsent![0].uploadId).toBeUndefined();
        expect(isCut).toBe(false);
      });

      it('una pujada que s\'encalla s\'atura sola', async () => {
        jest.useFakeTimers();
        let stop: (value: null) => void = () => undefined;
        const cancelAsync = jest.fn(async () => stop(null));
        task.mockImplementationOnce(() => ({ uploadAsync: () => new Promise((resolve) => { stop = resolve; }), cancelAsync }));
        mockedApiPost.mockResolvedValueOnce(intents('u1'));
        const result = upload('encallat', [files[0]]);
        await jest.advanceTimersByTimeAsync(31_000);
        expect(cancelAsync).toHaveBeenCalled();
        expect(await result).toMatchObject({ unsent: [files[0]], isCut: true });
        jest.useRealTimers();
      });

      it('un fitxer que ja no és al mòbil no es torna a provar', async () => {
        task.mockImplementationOnce(() => ({ uploadAsync: jest.fn().mockRejectedValue(new Error('no such file')) }));
        mockedApiPost.mockResolvedValueOnce(intents('u1'));
        mockFileInfo = { exists: false, size: 0 };
        const { failed, unsent } = await upload('perdut', [files[0]]);
        expect(failed).toEqual([{ upload_id: 'u1', reason: 'missing_file' }]);
        expect(unsent).toBeUndefined();
      });
    });

    it('avatar: no envia refuge_id i usa target=avatar', async () => {
      mockedApiPost
        .mockResolvedValueOnce(jsonResponse(201, { uploads: [{ upload_id: 'u1', put_url: 'https://r2/u1', headers: {}, expires_in: 600 }] }))
        .mockResolvedValueOnce(jsonResponse(200, { uploaded: [], failed: [] }));
      await MediaUploadService.uploadFiles({ target: 'avatar', refugeId: 'r1', files: [files[0]] });
      expect(mockedApiPost.mock.calls[0][1]).toEqual({
        target: 'avatar',
        rights_confirmed: true,
        files: [{ content_type: 'image/webp', size: 100 }],
      });
    });

    it('experiència: envia refuge_id i experience_id', async () => {
      mockedApiPost
        .mockResolvedValueOnce(jsonResponse(201, { uploads: [{ upload_id: 'u1', put_url: 'https://r2/u1', headers: {}, expires_in: 600 }] }))
        .mockResolvedValueOnce(jsonResponse(200, { uploaded: [], failed: [] }));
      await MediaUploadService.uploadFiles({ target: 'experience', refugeId: 'r1', experienceId: 'e1', files: [files[0]] });
      expect(mockedApiPost.mock.calls[0][1]).toEqual(
        expect.objectContaining({ target: 'experience', refuge_id: 'r1', experience_id: 'e1' })
      );
    });
  });
});
