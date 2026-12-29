import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Location, User } from '../models';

export interface ProfileExtras {
  counts: Pick<User, 'num_renovated_refuges' | 'num_shared_experiences' | 'uploaded_photos_keys'>;
  proposals: { toCheck?: number; pending: number; rejected: number };
  lastRefuges: Location[];
}

const USER = '@refugis_profile';
const EXTRAS = '@refugis_profile_extras';

async function read<T>(key: string, uid: string): Promise<T | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
    return saved?.uid === uid ? saved.data : null;
  } catch {
    return null;
  }
}
const keep = (key: string, uid: string, data: unknown) => AsyncStorage.setItem(key, JSON.stringify({ uid, data })).catch(() => undefined);

export const readUser = (uid: string) => read<User>(USER, uid);
export const keepUser = (user: User) => keep(USER, user.uid, user);
export const readExtras = (uid: string) => read<ProfileExtras>(EXTRAS, uid);
export const keepExtras = (uid: string, extras: ProfileExtras) => keep(EXTRAS, uid, extras);
export const forgetProfile = () => AsyncStorage.multiRemove([USER, EXTRAS]).catch(() => undefined);
