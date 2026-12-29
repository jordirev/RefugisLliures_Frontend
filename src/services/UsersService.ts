import { DataExport, User, Location, VisitedLocation } from '../models';
import { UserDTO } from './dto';
import { mapperUserRefugiInfoDTO, mapperUserRefugiInfoResponseDTO, mapUserFromDTO } from './mappers';
import { apiGet, apiPost, apiPatch, apiDelete } from './apiClient';
import { ApiError, buildApiError, COMMON_FAILURES, failure, NO_NETWORK_CODE, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';

export interface UserCreateData {
  username: string;
  email: string;
  language: string;
  avatar?: string;
  birth_date?: string;
}

export interface UserUpdateData {
  username?: string;
  email?: string;
  avatar?: string;
  language?: string;
  favourite_refuges?: number[];
  visited_refuges?: number[];
  renovations?: string[];
}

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

export class UsersService {
  static async createUser(userData: UserCreateData): Promise<User | null> {
    try {
      const response = await apiPost(`${API_BASE_URL}/users/`, userData);
      
      if (!response.ok) {
        const errorData = await readJsonSafe(response);
        console.error('Error creating user:', errorData);
        if (response.status === 403) {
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

  static async confirmAge(uid: string, birthDate: string): Promise<User | null> {
    const response = await apiPatch(userUrl(uid, 'age-confirmation/'), { birth_date: birthDate });
    if (response.ok) {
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

  static async getUserByUid(uid: string): Promise<User | null> {
    try {
      const response = await apiGet(userUrl(uid));
      
      if (!response.ok) {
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

  static async updateUser(uid: string, updateData: UserUpdateData): Promise<User | null> {
    return attempt(`updating user ${uid}`, () => apiPatch(userUrl(uid), updateData), async (response) => mapUserFromDTO(await response.json()));
  }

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

  static async getFavouriteRefuges(uid: string): Promise<Location[] | null> {
    return listRefuges(uid, 'favorite-refuges');
  }

  static async addFavouriteRefuge(uid: string, refuge_id: string): Promise<Location | null> {
    return addRefuge(uid, 'favorite-refuges', { refuge_id });
  }

  static async removeFavouriteRefuge(uid: string, refuge_id: string): Promise<boolean> {
    const url = userUrl(uid, `favorite-refuges/${pathId(refuge_id)}/`);
    return (await attempt('removing from favorite-refuges', () => apiDelete(url), () => true)) ?? false;
  }

  static async getVisitedRefuges(uid: string): Promise<VisitedLocation[] | null> {
    return listRefuges(uid, 'visited-refuges');
  }

  static async addVisitedRefuge(uid: string, refuge_id: string, visitedOn?: string): Promise<Location | null> {
    return addRefuge(uid, 'visited-refuges', visitedOn ? { refuge_id, visited_on: visitedOn } : { refuge_id });
  }

  static async removeVisitedRefuge(uid: string, refuge_id: string): Promise<boolean> {
    const url = userUrl(uid, `visited-refuges/${pathId(refuge_id)}/`);
    return (await attempt('removing from visited-refuges', () => apiDelete(url), () => true)) ?? false;
  }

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

  static async exportData(uid: string): Promise<DataExport> {
    const response = await apiGet(userUrl(uid, 'data-export/'));
    if (!response.ok) throw await buildApiError(response, "No s'han pogut baixar les dades");
    return response.json();
  }
}
