import AsyncStorage from '@react-native-async-storage/async-storage';
import { forgetAccount } from './outbox';

export const seenNoticesKey = (uid: string | undefined) => `seen-notices:${uid}`;

/** Un cop esborrat el compte, al telèfon tampoc no n'ha de quedar res. */
export const forgetAccountData = (uid: string) =>
  Promise.all([forgetAccount(uid), AsyncStorage.removeItem(seenNoticesKey(uid))]).then(() => undefined, () => undefined);
