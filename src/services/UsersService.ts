import { User, Location, VisitedLocation } from '../models';
import { UserDTO } from './dto';
import { mapperUserRefugiInfoDTO, mapperUserRefugiInfoResponseDTO, mapUserFromDTO } from './mappers';
import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import { ApiError, COMMON_FAILURES, failure, NO_NETWORK_CODE, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

/**
 * Interfície per a les dades de creació d'un usuari
 */
export interface UserCreateData {
  username: string;
  email: string;
  language: string;
  avatar?: string;
  /** Data de naixement (YYYY-MM-DD). El backend NO la desa: només age_confirmed_at */
  birth_date?: string;
}

/**
 * Interfície per a les dades d'actualització d'un usuari
 */
export interface UserUpdateData {
  username?: string;
  email?: string;
  avatar?: string;
  language?: string;
  favourite_refuges?: number[];
  visited_refuges?: number[];
  renovations?: string[];
}

/**
 * Fa la petició i en llegeix la resposta. Si falla ho apunta i torna null; un tall de connexió, però, es llança:
 * el que s'ha tocat es pot desar i enviar després.
 */
async function attempt<T>(what: string, send: () => Promise<Response>, read: (response: Response) => Promise<T> | T): Promise<T | null> {
  try {
    const response = await send();
    if (response.ok) return await read(response);
    console.error(`Error ${what}:`, await readJsonSafe(response));
  } catch (error) {
    console.error(`Error ${what}:`, error);
    if (error instanceof ApiError && error.code === NO_NETWORK_CODE) throw error;
  }
  return null;
}

const userUrl = (uid: string, path = '') => `${API_BASE_URL}/users/${pathId(uid)}/${path}`;

/** Les llistes de refugis de l'usuari: les dues van igual. */
type SavedList = 'favorite-refuges' | 'visited-refuges';

const listRefuges = (uid: string, list: SavedList) =>
  attempt(`fetching ${list}`, () => apiGet(userUrl(uid, `${list}/`)), async (response): Promise<VisitedLocation[]> => {
    const data = await response.json();
    if (Array.isArray(data?.results)) return mapperUserRefugiInfoResponseDTO(data.results);
    console.warn(`Invalid ${list} response`);
    return [];
  });

const addRefuge = (uid: string, list: SavedList, body: { refuge_id: string; visited_on?: string }) =>
  attempt(`adding to ${list}`, () => apiPost(userUrl(uid, `${list}/`), body), async (response): Promise<Location | null> => {
    const data = await response.json();
    return data ? mapperUserRefugiInfoDTO(data) : null;
  });

/**
 * Servei per gestionar les crides relacionades amb usuaris
 */
export class UsersService {
  /**
   * Crea un nou usuari
   * POST /users/
   * 
   * @param userData - Dades de l'usuari a crear
   * @returns L'usuari creat o null si hi ha error
   * @throws ApiError amb codi `underage` (403) si l'usuari té menys de 16 anys
   */
  static async createUser(userData: UserCreateData): Promise<User | null> {
    try {
      const response = await apiPost(`${API_BASE_URL}/users/`, userData);
      
      if (!response.ok) {
        const errorData = await readJsonSafe(response);
        console.error('Error creating user:', errorData);
        if (response.status === 403) {
          // L'únic 403 del registre és l'edat mínima (contracte: 403 underage)
          throw new ApiError('Edat inferior a la mínima', 'underage', 403, errorData);
        }
        return null;
      }
      
      const data: UserDTO = await response.json();
      return mapUserFromDTO(data);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      console.error('Error creating user:', err);
      return null;
    }
  }

  /**
   * Confirma l'edat mínima d'un usuari existent (usuaris antics i de Google).
   * PATCH /api/users/{uid}/age-confirmation/  {birth_date}
   * El backend desa només age_confirmed_at i age_threshold (minimització).
   *
   * @throws ApiError amb codi `underage` (403) o `unknown`
   */
  static async confirmAge(uid: string, birthDate: string): Promise<User | null> {
    const response = await apiPatch(userUrl(uid, 'age-confirmation/'), { birth_date: birthDate });
    if (response.ok) {
      // 200 → usuari serialitzat amb age_confirmed: true
      const user = await readJsonSafe(response);
      return user && typeof user === 'object' && user.uid ? mapUserFromDTO(user as UserDTO) : null;
    }
    const data = await readJsonSafe(response);
    if (response.status === 403) {
      throw new ApiError('Edat inferior a la mínima', 'underage', 403, data);
    }
    throw new ApiError(
      (data && (data.error || data.detail)) || 'No s\'ha pogut confirmar l\'edat',
      response.status === 400 ? 'validation' : 'unknown',
      response.status,
      data
    );
  }

  /**
   * Obté un usuari per UID
   * GET /users/{uid}/
   * 
   * @param uid - UID de l'usuari
   * @returns L'usuari o null si no es troba
   */
  static async getUserByUid(uid: string): Promise<User | null> {
    try {
      const response = await apiGet(userUrl(uid));
      
      if (!response.ok) {
        // Un 404 és normal just després de registrar-se: encara no és al backend
        if (response.status !== 404) console.error(`Error fetching user ${uid}:`, response.statusText);
        return null;
      }
      
      const data: UserDTO = await response.json();
      return mapUserFromDTO(data);
    } catch (err) {
      console.error(`Error fetching user ${uid}:`, err);
      return null;
    }
  }

  /**
   * Actualitza les dades d'un usuari
   * PATCH /users/{uid}/
   * 
   * @param uid - UID de l'usuari
   * @param updateData - Dades a actualitzar
   * @returns L'usuari actualitzat o null si hi ha error
   */
  static async updateUser(uid: string, updateData: UserUpdateData): Promise<User | null> {
    return attempt(`updating user ${uid}`, () => apiPatch(userUrl(uid), updateData), async (response) => mapUserFromDTO(await response.json()));
  }

  /**
   * Elimina un usuari i retorna l'status HTTP (necessari per decidir si es reintenta).
   * DELETE /users/{uid}/  ->  204 | 401 | 403 | 500 {error, error_id}
   * El backend és idempotent: repetir el DELETE amb el mateix token després d'un 500 de Firebase retorna 204.
   *
   * @returns `{ ok, status }`; `status` és null si no hi ha resposta (error de xarxa)
   */
  static async deleteUserWithStatus(uid: string): Promise<{ ok: boolean; status: number | null }> {
    try {
      const response = await apiDelete(userUrl(uid));
      if (!response.ok) {
        try {
          console.error(`Error deleting user ${uid}:`, await response.json());
        } catch {
          console.error(`Error deleting user ${uid}: HTTP ${response.status}`);
        }
        return { ok: false, status: response.status };
      }
      return { ok: true, status: response.status };
    } catch (err) {
      console.error(`Error deleting user ${uid}:`, err);
      return { ok: false, status: null };
    }
  }

  /** GET /users/{uid}/favorite-refuges/ · null si hi ha error */
  static async getFavouriteRefuges(uid: string): Promise<Location[] | null> {
    return listRefuges(uid, 'favorite-refuges');
  }

  /** POST /users/{uid}/favorite-refuges/ · el refugi afegit, o null si hi ha error */
  static async addFavouriteRefuge(uid: string, refuge_id: string): Promise<Location | null> {
    return addRefuge(uid, 'favorite-refuges', { refuge_id });
  }

  /** DELETE /users/{uid}/favorite-refuges/{refuge_id}/ · false si hi ha error */
  static async removeFavouriteRefuge(uid: string, refuge_id: string): Promise<boolean> {
    const url = userUrl(uid, `favorite-refuges/${pathId(refuge_id)}/`);
    return (await attempt('removing from favorite-refuges', () => apiDelete(url), () => true)) ?? false;
  }

  /** GET /users/{uid}/visited-refuges/ · null si hi ha error */
  static async getVisitedRefuges(uid: string): Promise<VisitedLocation[] | null> {
    return listRefuges(uid, 'visited-refuges');
  }

  /**
   * POST /users/{uid}/visited-refuges/ · el refugi afegit, o null si hi ha error
   *
   * @param visitedOn - Dia de la visita (AAAA-MM-DD). Si ja era visitat, el servidor es queda la data més recent
   */
  static async addVisitedRefuge(uid: string, refuge_id: string, visitedOn?: string): Promise<Location | null> {
    return addRefuge(uid, 'visited-refuges', visitedOn ? { refuge_id, visited_on: visitedOn } : { refuge_id });
  }

  // La pujada de l'avatar es fa amb URL PUT prefirmada (MediaUploadService,
  // target=avatar) des de useMediaUpload; l'antic PATCH multipart /avatar/ ja no s'usa.

  /**
   * Elimina l'avatar d'un usuari
   * DELETE /users/{uid}/avatar/
   * @throws Error amb missatge descriptiu en cas d'error
   */
  static async deleteAvatar(uid: string): Promise<boolean> {
    const response = await apiDelete(userUrl(uid, 'avatar/'));
    if (!response.ok) {
      throw await failure(response, {
        fixed: {
          ...COMMON_FAILURES,
          403: 'No tens permisos per eliminar aquest avatar. Només el mateix usuari pot fer-ho.',
          404: "Avatar no trobat o l'usuari no té cap avatar",
        },
        other: "No s'ha pogut eliminar l'avatar",
      });
    }
    return true;
  }
}
