import { mediaTypeOf } from '../utils/pickedMedia';
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { createUploadTask, FileSystemUploadType } from 'expo-file-system/legacy';
import { apiPost } from './apiClient';
import { ApiError, extractApiErrorCode, isRetriable, NO_NETWORK_CODE, readJsonSafe, mustWait } from './apiErrors';
import { ImageMetadataDTO } from './dto/RefugiDTO';
import { mapImageMetadataFromDTO } from './mappers/RefugiMapper';
import { ImageMetadata, MediaType } from '../models';
import { API_BASE_URL } from '../config/api';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'] as const;
export const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm'] as const;

const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

export const MAX_FILES_PER_INTENT = 10;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 60;
export const IMAGE_MAX_LONG_EDGE = 2048;
export const VIDEO_MAX_LONG_EDGE = 1280;
export const AVATAR_MAX_LONG_EDGE = 1024;
const PREVIEW_MAX_LONG_EDGE = 320;
export const IMAGE_WEBP_QUALITY = 0.8;

const INTENT_TIMEOUT_MS = 30_000;
const CONFIRM_TIMEOUT_MS = 3 * 60_000;
const STALL_MS = 30_000;

export const UPLOAD_INTENT_ERROR_CODES = ['age_not_confirmed', 'user_blocked', 'not_owner', 'not_participant'] as const;

export const TOO_MANY_PENDING_UPLOADS_CODE = 'too_many_pending_uploads';

export type UploadTarget = 'refuge' | 'experience' | 'renovation' | 'avatar';

export interface PickedAsset {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  width?: number | null;
  height?: number | null;
  /** Durada del vídeo en mil·lisegons (expo-image-picker) */
  duration?: number | null;
  type?: string | null;
  takenAt?: string;
}

export interface PreparedMediaFile {
  uri: string;
  contentType: string;
  size: number;
  mediaType: MediaType;
  width?: number;
  height?: number;
  takenAt?: string;
  uploadId?: string;
  poster?: string;
}

export interface MediaValidationResult {
  ok: boolean;
  mediaType?: MediaType;
  contentType?: string;
  reason?: 'invalid_type';
}

export interface UploadIntentRequestDTO {
  target: UploadTarget;
  refuge_id?: string;
  experience_id?: string;
  renovation_id?: string;
  rights_confirmed: true;
  files: Array<{ content_type: string; size: number; taken_at?: string }>;
}

export interface UploadIntentDTO {
  upload_id: string;
  put_url: string;
  headers: Record<string, string>;
  expires_in: number;
}

export interface UploadIntentResponseDTO {
  uploads: UploadIntentDTO[];
}

export interface UploadFailureDTO {
  upload_id: string;
  reason: string;
}

export interface UploadConfirmResponseDTO {
  uploaded: ImageMetadataDTO[];
  failed: UploadFailureDTO[];
}

export interface MediaUploadResult {
  uploaded: ImageMetadata[];
  failed: UploadFailureDTO[];
  unsent?: PreparedMediaFile[];
  isCut?: boolean;
}

export interface UploadFilesParams {
  target: UploadTarget;
  refugeId?: string;
  experienceId?: string;
  renovationId?: string;
  files: PreparedMediaFile[];
  onProgress?: (progress: number) => void;
}

export class MediaUploadError extends ApiError {
  constructor(message: string, code: string, status = 0, details?: unknown) {
    super(message, code, status, details);
    this.name = 'MediaUploadError';
  }
}

export function getExtension(nameOrUri?: string | null): string | null {
  if (!nameOrUri) return null;
  const clean = nameOrUri.split('?')[0].split('#')[0];
  const last = clean.split('/').pop() || '';
  const dot = last.lastIndexOf('.');
  if (dot < 0 || dot === last.length - 1) return null;
  return last.slice(dot + 1).toLowerCase();
}

function normalizeMime(mime?: string | null): string | null {
  if (!mime) return null;
  const m = mime.toLowerCase().split(';')[0].trim();
  if (m === 'image/jpg') return 'image/jpeg';
  return m;
}

/**
 * Carrega react-native-compressor en temps d'execució: és un mòdul natiu i no existeix
 * a Expo Go ni a web. Si no hi és, el vídeo es puja sense recomprimir (si compleix límits).
 */
function loadCompressor(): any | null {
  try {
    return require('react-native-compressor');
  } catch {
    return null;
  }
}

async function getFileSize(uri: string, fallback?: number | null): Promise<number> {
  try {
    const localFile = new File(uri);
    if (localFile.exists && typeof localFile.size === 'number') return localFile.size;
  } catch {
  }
  return typeof fallback === 'number' ? fallback : 0;
}

async function postWithin(url: string, body: unknown, ms: number): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    return await apiPost(url, body, { signal: abort.signal });
  } catch (error) {
    throw abort.signal.aborted ? new MediaUploadError('El servidor no contesta', NO_NETWORK_CODE) : error;
  } finally {
    clearTimeout(timer);
  }
}

function isGone(uri: string): boolean {
  try {
    return Platform.OS !== 'web' && !new File(uri).exists;
  } catch {
    return false;
  }
}

const spareIntents = new Map<string, { intent: UploadIntentDTO; until: number }>();
const spareKey = ({ target, refugeId, experienceId, renovationId }: UploadFilesParams, file: PreparedMediaFile) => [target, refugeId, experienceId, renovationId, file.uri].join('|');

export class MediaUploadService {
  static validateAsset(asset: PickedAsset, options: { imagesOnly?: boolean } = {}): MediaValidationResult {
    const mime = normalizeMime(asset.mimeType);
    const ext = getExtension(asset.fileName) || getExtension(asset.uri);

    const mimeIsImage = !!mime && (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
    const mimeIsVideo = !!mime && (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mime);
    const extIsImage = !!ext && (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);
    const extIsVideo = !!ext && (ALLOWED_VIDEO_EXTENSIONS as readonly string[]).includes(ext);

    if (!mime && !ext) return { ok: false, reason: 'invalid_type' };
    if (mime && !mimeIsImage && !mimeIsVideo) return { ok: false, reason: 'invalid_type' };
    if (ext && !extIsImage && !extIsVideo) return { ok: false, reason: 'invalid_type' };
    if (mime && ext && ((mimeIsImage && extIsVideo) || (mimeIsVideo && extIsImage))) {
      return { ok: false, reason: 'invalid_type' };
    }

    const mediaType: MediaType = mimeIsVideo || (!mime && extIsVideo) ? 'video' : 'image';
    if (options.imagesOnly && mediaType !== 'image') return { ok: false, reason: 'invalid_type' };

    const contentType = mime || EXTENSION_TO_MIME[ext as string];
    return { ok: true, mediaType, contentType };
  }

  static async compressImage(
    asset: PickedAsset,
    maxEdge: number = IMAGE_MAX_LONG_EDGE
  ): Promise<PreparedMediaFile> {
    const width = asset.width || 0;
    const height = asset.height || 0;
    const context = ImageManipulator.ImageManipulator.manipulate(asset.uri);
    if (width > 0 && height > 0 && Math.max(width, height) > maxEdge) {
      context.resize(width >= height ? { width: maxEdge } : { height: maxEdge });
    }

    const image = await context.renderAsync();
    const result = await image.saveAsync({
      compress: IMAGE_WEBP_QUALITY,
      format: ImageManipulator.SaveFormat.WEBP,
    });

    const size = await getFileSize(result.uri, null);
    if (size > MAX_IMAGE_BYTES) {
      throw new MediaUploadError('La imatge és massa gran fins i tot després de comprimir-la', 'too_large');
    }

    return {
      uri: result.uri,
      contentType: 'image/webp',
      size,
      mediaType: 'image',
      width: result.width,
      height: result.height,
    };
  }

  static async compressVideo(asset: PickedAsset, originalContentType: string): Promise<PreparedMediaFile> {
    const compressor = loadCompressor();

    // Durada: primer la del picker (ms); si no hi és, la de les metadades del compressor (s)
    let durationSeconds: number | null =
      typeof asset.duration === 'number' && asset.duration > 0 ? asset.duration / 1000 : null;
    if (durationSeconds === null && compressor?.getVideoMetaData) {
      try {
        const meta = await compressor.getVideoMetaData(asset.uri);
        if (meta && typeof meta.duration === 'number') durationSeconds = meta.duration;
      } catch {
      }
    }
    if (durationSeconds !== null && durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
      throw new MediaUploadError('El vídeo supera la durada màxima', 'too_long');
    }

    let uri = asset.uri;
    let contentType = originalContentType;
    if (compressor?.Video?.compress) {
      try {
        uri = await compressor.Video.compress(asset.uri, { compressionMethod: 'auto', maxSize: VIDEO_MAX_LONG_EDGE });
        contentType = 'video/mp4';
      } catch (error) {
        console.warn('[MediaUploadService] No s\'ha pogut comprimir el vídeo', error);
        throw new MediaUploadError('No s\'ha pogut preparar el vídeo', 'compression_failed');
      }
    }

    const size = await getFileSize(uri, uri === asset.uri ? asset.fileSize : null);
    if (size > MAX_VIDEO_BYTES) {
      throw new MediaUploadError('El vídeo és massa gran fins i tot després de comprimir-lo', 'too_large');
    }

    const poster = await MediaUploadService.posterOf(uri);
    return { uri, contentType, size, mediaType: 'video', width: asset.width || undefined, height: asset.height || undefined, ...(poster ? { poster } : null) };
  }

  private static async posterOf(uri: string): Promise<string | undefined> {
    try {
      return (await loadCompressor()?.createVideoThumbnail?.(uri))?.path;
    } catch (error) {
      console.warn('[MediaUploadService] No s\'ha pogut treure la portada del vídeo', error);
      return undefined;
    }
  }

  /** Miniatura d'un fitxer que no s'enviarà, sense la ubicació de l'original. */
  static async previewOf(asset: PickedAsset): Promise<string | undefined> {
    if (mediaTypeOf(asset) === 'video') return MediaUploadService.posterOf(asset.uri);
    try {
      return (await MediaUploadService.compressImage(asset, PREVIEW_MAX_LONG_EDGE)).uri;
    } catch (error) {
      console.warn('[MediaUploadService] No s\'ha pogut fer la miniatura', error);
      return undefined;
    }
  }

  static async prepareAsset(
    asset: PickedAsset,
    options: { imagesOnly?: boolean; maxImageEdge?: number } = {}
  ): Promise<PreparedMediaFile> {
    const validation = MediaUploadService.validateAsset(asset, { imagesOnly: options.imagesOnly });
    if (!validation.ok || !validation.contentType || !validation.mediaType) {
      throw new MediaUploadError('Tipus de fitxer no permès', 'invalid_type');
    }

    if (validation.mediaType === 'video') {
      return MediaUploadService.compressVideo(asset, validation.contentType);
    }

    try {
      const image = await MediaUploadService.compressImage(asset, options.maxImageEdge ?? IMAGE_MAX_LONG_EDGE);
      return asset.takenAt ? { ...image, takenAt: asset.takenAt } : image;
    } catch (error) {
      if (error instanceof MediaUploadError) throw error;
      console.warn('[MediaUploadService] Error comprimint la imatge', error);
      throw new MediaUploadError('No s\'ha pogut preparar la imatge', 'compression_failed');
    }
  }

  static async createUploadIntents(body: UploadIntentRequestDTO): Promise<UploadIntentDTO[]> {
    if (!body.files.length) {
      throw new MediaUploadError('No hi ha fitxers per pujar', 'validation', 400);
    }
    if (body.files.length > MAX_FILES_PER_INTENT) {
      throw new MediaUploadError('Com a màxim es poden pujar 10 fitxers alhora', 'too_many_files', 400);
    }

    const response = await postWithin(`${API_BASE_URL}/media/upload-intents/`, body, INTENT_TIMEOUT_MS);
    if (!response.ok) {
      const data = await readJsonSafe(response);
      throw MediaUploadService.toUploadError(response.status, data);
    }

    const data: UploadIntentResponseDTO = await response.json();
    if (!data || !Array.isArray(data.uploads)) {
      throw new MediaUploadError('Resposta invàlida del servidor', 'unknown', response.status);
    }
    return data.uploads;
  }

  static async confirmUploads(uploadIds: string[]): Promise<UploadConfirmResponseDTO> {
    const response = await postWithin(`${API_BASE_URL}/media/upload-intents/confirm/`, { upload_ids: uploadIds }, CONFIRM_TIMEOUT_MS);
    if (!response.ok) {
      const data = await readJsonSafe(response);
      throw MediaUploadService.toUploadError(response.status, data);
    }
    const data: UploadConfirmResponseDTO = await response.json();
    return {
      uploaded: Array.isArray(data?.uploaded) ? data.uploaded : [],
      failed: Array.isArray(data?.failed) ? data.failed : [],
    };
  }

  /**
   * PUT directe a l'emmagatzematge (R2) amb la URL prefirmada.
   * No s'afegeix el token de Firebase: la URL ja porta la signatura.
   */
  static async putFile(
    intent: UploadIntentDTO,
    file: PreparedMediaFile,
    onProgress?: (sent: number, total: number) => void
  ): Promise<void> {
    const headers = { ...(intent.headers || {}) };

    if (Platform.OS !== 'web') {
      // La pujada es manté a l'API legacy d'expo-file-system (no deprecada a SDK 55):
      // l'API nova encara no té pujada amb progrés real i `expo/fetch` podria sobreescriure
      // el Content-Type de la URL prefirmada (risc de 403 a R2).
      let timer: ReturnType<typeof setTimeout> | undefined;
      const watch = () => {
        clearTimeout(timer);
        timer = setTimeout(() => void task.cancelAsync().catch(() => undefined), STALL_MS);
      };
      const task = createUploadTask(
        intent.put_url,
        file.uri,
        {
          httpMethod: 'PUT',
          uploadType: FileSystemUploadType.BINARY_CONTENT,
          headers,
        },
        (data) => {
          watch();
          onProgress?.(data.totalBytesSent, data.totalBytesExpectedToSend || file.size);
        }
      );
      watch();
      const result = await task.uploadAsync().finally(() => clearTimeout(timer));
      if (!result || result.status < 200 || result.status >= 300) {
        throw new MediaUploadError(`Error ${result?.status ?? '?'} pujant el fitxer`, 'put_failed', result?.status ?? 0);
      }
      onProgress?.(file.size, file.size);
      return;
    }

    const blob = await (await fetch(file.uri)).blob();
    const response = await fetch(intent.put_url, { method: 'PUT', headers, body: blob });
    if (!response.ok) {
      throw new MediaUploadError(`Error ${response.status} pujant el fitxer`, 'put_failed', response.status);
    }
    onProgress?.(file.size, file.size);
  }

  private static async intentsFor(params: UploadFilesParams): Promise<Array<UploadIntentDTO | undefined>> {
    const { target, refugeId, experienceId, renovationId, files } = params;
    const spare = files.map((file) => {
      const found = spareIntents.get(spareKey(params, file));
      return found && found.until > Date.now() ? found.intent : undefined;
    });
    const missing = files.filter((file, index) => !file.uploadId && !spare[index]);
    if (!missing.length && files.length) return spare;

    const body: UploadIntentRequestDTO = {
      target,
      rights_confirmed: true,
      files: missing.map((f) => ({ content_type: f.contentType, size: f.size, ...(f.takenAt && target !== 'avatar' ? { taken_at: f.takenAt } : null) })),
    };
    if (refugeId && target !== 'avatar') body.refuge_id = refugeId;
    if (experienceId && target === 'experience') body.experience_id = experienceId;
    if (renovationId && target === 'renovation') body.renovation_id = renovationId;
    const created = await MediaUploadService.createUploadIntents(body);
    return files.map((file, index) => spare[index] ?? created[missing.indexOf(file)]);
  }

  static async uploadFiles(params: UploadFilesParams): Promise<MediaUploadResult> {
    const { files, onProgress } = params;
    const intents = await MediaUploadService.intentsFor(params);

    const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0) || 1;
    let doneBytes = 0;
    onProgress?.(0);

    const arrived = new Map<string, PreparedMediaFile>();
    const failed: UploadFailureDTO[] = [];
    const again = new Map<PreparedMediaFile, PreparedMediaFile>();
    let isCut = false;
    const giveBack = (uploadId: string, file: PreparedMediaFile, reason = 'put_failed', kept: PreparedMediaFile = file) => {
      failed.push({ upload_id: uploadId, reason });
      again.set(file, kept);
    };
    const outcome = (uploaded: ImageMetadata[]): MediaUploadResult => ({
      uploaded,
      failed,
      ...(again.size ? { unsent: files.flatMap((file) => again.get(file) ?? []), isCut } : null),
    });

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const intent = intents[i];
      if (file.uploadId) arrived.set(file.uploadId, file);
      else if (!intent) continue;
      else if (isCut) {
        giveBack(intent.upload_id, file);
        continue;
      } else {
        const key = spareKey(params, file);
        spareIntents.delete(key);
        try {
          await MediaUploadService.putFile(intent, file, (sent) => {
            onProgress?.(Math.min(1, (doneBytes + sent) / totalBytes));
          });
          arrived.set(intent.upload_id, file);
        } catch (error: any) {
          console.error('[MediaUploadService] PUT fallit', error);
          if (isGone(file.uri)) failed.push({ upload_id: intent.upload_id, reason: 'missing_file' });
          else {
            giveBack(intent.upload_id, file);
            isCut = !error?.status;
            if (isCut) spareIntents.set(key, { intent, until: Date.now() + (intent.expires_in * 1000) / 2 });
          }
        }
      }
      doneBytes += file.size || 0;
      onProgress?.(Math.min(1, doneBytes / totalBytes));
    }

    if (!arrived.size) return outcome([]);

    let confirm: UploadConfirmResponseDTO;
    try {
      confirm = await MediaUploadService.confirmUploads([...arrived.keys()].reverse());
    } catch (error: any) {
      if (error?.status >= 400 && error.status < 500 && error.status !== 429 && !mustWait(error)) throw error;
      arrived.forEach((file, uploadId) => giveBack(uploadId, file, 'put_failed', { ...file, uploadId }));
      isCut = isCut || error?.code === NO_NETWORK_CODE;
      return outcome([]);
    }
    for (const failure of confirm.failed) {
      const file = arrived.get(failure.upload_id);
      if (!file || !isRetriable(failure)) failed.push(failure);
      else giveBack(failure.upload_id, file, failure.reason, { ...file, uploadId: failure.reason === 'retry_later' ? failure.upload_id : undefined });
    }
    return outcome(confirm.uploaded.map(mapImageMetadataFromDTO).reverse());
  }

  static toUploadError(status: number, data: any): MediaUploadError {
    const message = (data && (data.message || data.error || data.detail)) || `Error ${status}`;
    if (status === 403) {
      const code = extractApiErrorCode(data, UPLOAD_INTENT_ERROR_CODES) || 'forbidden';
      return new MediaUploadError(String(message), code, status, data);
    }
    if (status === 429) {
      const code = extractApiErrorCode(data, [TOO_MANY_PENDING_UPLOADS_CODE]) || TOO_MANY_PENDING_UPLOADS_CODE;
      return new MediaUploadError(String(message), code, status, data);
    }
    if (status === 409) return new MediaUploadError(String(message), extractApiErrorCode(data, ['renovation_not_finished']) || 'unknown', status, data);
    if (status === 404) return new MediaUploadError(String(message), 'not_found', status, data);
    if (status === 400) return new MediaUploadError(String(message), 'validation', status, data);
    if (status === 401) return new MediaUploadError(String(message), 'unauthenticated', status, data);
    return new MediaUploadError(String(message), 'unknown', status, data);
  }
}
