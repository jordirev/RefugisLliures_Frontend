import AsyncStorage from '@react-native-async-storage/async-storage';
import { forgetAccount } from './outbox';

export const seenNoticesKey = (uid: string | undefined) => `seen-notices:${uid}`;

export const forgetAccountData = (uid: string) =>
  Promise.all([forgetAccount(uid), AsyncStorage.removeItem(seenNoticesKey(uid))]).then(() => undefined, () => undefined);
