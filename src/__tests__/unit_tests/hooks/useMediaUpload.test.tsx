import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { getFailureReasonKey, getUploadErrorKey, useMediaUpload } from '../../../hooks/useMediaUpload';
import { MediaUploadError, MediaUploadService } from '../../../services/MediaUploadService';

const mockedPicker = ImagePicker as jest.Mocked<typeof ImagePicker>;
const photo = { uri: 'file:///photo.jpg', fileName: 'photo.jpg', mimeType: 'image/jpeg', width: 4000, height: 3000 };
const pdf = { uri: 'file:///doc.pdf', fileName: 'doc.pdf', mimeType: 'application/pdf' };
const prepared = [{ uri: 'file:///a.webp', contentType: 'image/webp', size: 2048, mediaType: 'image' as const }];

describe('useMediaUpload', () => {
  let queryClient: QueryClient;
  let uploadSpy: jest.SpyInstance;
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  const renderUpload = () => renderHook(() => useMediaUpload(), { wrapper });
  const run = async <T,>(work: () => Promise<T>) => {
    let value!: T;
    await act(async () => { value = await work(); });
    return value;
  };

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    mockedPicker.launchImageLibraryAsync.mockClear();
    mockedPicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [photo, pdf] } as any);
    uploadSpy = jest.spyOn(MediaUploadService, 'uploadFiles').mockResolvedValue({ uploaded: [{ key: 'k1', url: 'u', uploaded_at: 'd', creator_uid: 'me' }], failed: [] });
  });
  afterEach(() => {
    uploadSpy.mockRestore();
    queryClient.clear();
  });

  it('tria imatges i vídeos, i separa els fitxers no permesos amb el seu motiu, sense pujar res', async () => {
    const { result } = await renderUpload();
    const picked = await run(() => result.current.pick());
    expect(mockedPicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: 10 }));
    expect(picked).toEqual({ status: 'picked', files: [expect.objectContaining({ contentType: 'image/webp', mediaType: 'image' })], rejected: [expect.objectContaining({ name: 'doc', code: 'invalid_type', mediaType: 'image' })] });
    expect(uploadSpy).not.toHaveBeenCalled();
  });

  it('els fitxers que passen del límit queden fora', async () => {
    mockedPicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [photo, { ...photo, fileName: 'segona.jpg' }] } as any);
    const { result } = await renderUpload();
    const picked: any = await run(() => result.current.pick({ limit: 1 }));
    expect(picked.files).toHaveLength(1);
    expect(picked.rejected).toEqual([expect.objectContaining({ name: 'segona', code: 'too_many_files' })]);
  });

  it('d\'un vídeo rebutjat en torna la portada, i si no se\'n pot treure, el vídeo sense portada', async () => {
    const clip = { uri: 'file:///clip.mp4', fileName: 'clip.mp4', mimeType: 'video/mp4', duration: 94_000 };
    mockedPicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [clip, { ...clip, uri: 'file:///altre.mp4', fileName: 'altre.mp4' }] } as any);
    const previewOf = jest.spyOn(MediaUploadService, 'previewOf').mockImplementation(async ({ uri }) => (uri === clip.uri ? 'file:///clip.jpeg' : undefined));
    const { result } = await renderUpload();
    const picked: any = await run(() => result.current.pick());
    expect(picked.rejected).toEqual([
      { name: 'clip', code: 'too_long', mediaType: 'video', preview: 'file:///clip.jpeg' },
      { name: 'altre', code: 'too_long', mediaType: 'video' },
    ]);
    previewOf.mockRestore();
  });

  it('avatar: una sola imatge, i un vídeo es rebutja', async () => {
    mockedPicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///clip.mp4', fileName: 'clip.mp4', mimeType: 'video/mp4' }] } as any);
    const { result } = await renderUpload();
    const picked: any = await run(() => result.current.pick({ avatar: true }));
    expect(mockedPicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'], allowsMultipleSelection: false, selectionLimit: 1 }));
    expect(picked.files).toHaveLength(0);
    expect(picked.rejected).toHaveLength(1);
  });

  it('no demana cap permís de galeria, i diu si no s\'ha triat res', async () => {
    const { result } = await renderUpload();
    mockedPicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true, assets: null } as any);
    expect(await run(() => result.current.pick())).toEqual({ status: 'cancelled' });
    expect(mockedPicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  });

  it('envia el que s\'ha triat, sense l\'usuari', async () => {
    uploadSpy.mockResolvedValueOnce({ uploaded: [], failed: [] });
    const { result } = await renderUpload();
    await run(() => result.current.upload({ target: 'refuge', refugeId: 'r1', uid: 'me', files: prepared }));
    expect(uploadSpy).toHaveBeenCalledWith(expect.objectContaining({ target: 'refuge', refugeId: 'r1', files: prepared }));
    expect(uploadSpy.mock.calls[0][0]).not.toHaveProperty('uid');
  });

  it('invalida refugi, mitjans, experiències, llista i usuari després de pujar', async () => {
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    const { result } = await renderUpload();
    await run(() => result.current.upload({ target: 'refuge', refugeId: 'r1', uid: 'me', files: prepared }));
    expect(invalidateSpy.mock.calls.map((call: any) => call[0].queryKey)).toEqual(expect.arrayContaining([
      ['refuges', 'detail', 'r1'], ['refugeMedia', 'r1'], ['experiences', 'refuge', 'r1'], ['refuges', 'list'], ['users', 'detail', 'me'],
    ]));
  });

  it.each(['user_blocked', 'age_not_confirmed', 'not_owner', 'too_many_pending_uploads'])('propaga l\'error %s a la pantalla i no reintenta', async (code) => {
    uploadSpy.mockRejectedValueOnce(new MediaUploadError('no', code, 403));
    const { result } = await renderUpload();
    await act(async () => {
      await expect(result.current.upload({ target: 'refuge', refugeId: 'r1', files: prepared })).rejects.toMatchObject({ code });
    });
    expect(uploadSpy).toHaveBeenCalledTimes(1);
  });

  it('torna les fallades parcials', async () => {
    const failed = [{ upload_id: 'u1', reason: 'moderation_blocked' }];
    uploadSpy.mockResolvedValueOnce({ uploaded: [], failed });
    const { result } = await renderUpload();
    expect(await run(() => result.current.upload({ target: 'refuge', refugeId: 'r1', files: prepared }))).toEqual({ uploaded: [], failed });
  });

  it('cada codi té el seu text, i un de desconegut un de general', () => {
    expect(getUploadErrorKey('user_blocked')).toBe('media.errors.userBlocked');
    expect(getUploadErrorKey('too_many_pending_uploads')).toBe('media.errors.tooManyPendingUploads');
    expect(getUploadErrorKey('nou_codi')).toBe('media.errors.uploadFailed');
    expect(getFailureReasonKey('moderation_blocked')).toBe('media.failureReasons.moderation_blocked');
    expect(getFailureReasonKey(null)).toBe('media.failureReasons.unknown');
  });
});
