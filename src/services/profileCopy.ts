/**
 * Còpia del perfil propi al telèfon: es veu a l'instant en obrir l'app, i també sense connexió.
 * Hi ha un sol compte cada vegada, i en tancar la sessió s'esborra. No hi va ni el correu ni cap clau de la sessió.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Location, User, VisitedRefuge } from '../models';

/** El que el perfil ensenya i no ve amb l'usuari. */
export interface ProfileExtras {
  counts: Pick<User, 'num_renovated_refuges' | 'num_shared_experiences' | 'uploaded_photos_keys'>;
  proposals: { pending: number; rejected: number };
  lastRefuges: Location[];
}

/** Les llistes senceres de Desats, per veure-les sense connexió encara que els refugis no s'hagin baixat. */
export interface RefugeLists { favourites: Location[]; visited: VisitedRefuge[] }

const USER = '@refugis_profile';
const EXTRAS = '@refugis_profile_extras';
const LISTS = { favourites: '@refugis_favourites', visited: '@refugis_visited' } as const;

async function read<T>(key: string, uid: string): Promise<T | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
    return saved?.uid === uid ? saved.data : null;
  } catch {
    return null;
  }
}
// Sense espai al telèfon només es perd la còpia: el perfil de debò és al servidor
const keep = (key: string, uid: string, data: unknown) => AsyncStorage.setItem(key, JSON.stringify({ uid, data })).catch(() => undefined);

export const readUser = (uid: string) => read<User>(USER, uid);
export const keepUser = (user: User) => keep(USER, user.uid, user);
export const readExtras = (uid: string) => read<ProfileExtras>(EXTRAS, uid);
export const keepExtras = (uid: string, extras: ProfileExtras) => keep(EXTRAS, uid, extras);
export const readList = <K extends keyof RefugeLists>(list: K, uid: string) => read<RefugeLists[K]>(LISTS[list], uid);
export const keepList = <K extends keyof RefugeLists>(list: K, uid: string, items: RefugeLists[K]) => keep(LISTS[list], uid, items);
export const forgetProfile = () => AsyncStorage.multiRemove([USER, EXTRAS, ...Object.values(LISTS)]).catch(() => undefined);
