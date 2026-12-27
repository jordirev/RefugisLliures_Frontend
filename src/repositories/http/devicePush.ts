import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import i18n from '../../i18n';
import { NOTIFICATION_KINDS, type NotificationKind } from '../../models';
import { NotificationsService } from '../../services/NotificationsService';
import type { PushRepository } from '../types';

const isSupported = Platform.OS === 'android';
/** El mateix nom que `ANDROID_CHANNEL` al backend i `defaultChannel` a app.config.js. */
const CHANNEL = 'avisos';
const OWNER_KEY = '@refugis_push_uid';

type Response = Notifications.NotificationResponse;
const kindOf = (notification: Notifications.Notification) => NOTIFICATION_KINDS.find((kind) => kind === notification.request.content.data?.kind);

// En obrir l'app des d'un avís, Android el pot donar dues vegades: com a últim i a qui escolta
let lastOpened: string | undefined;
function open(response: Response | null): { path: string; kind?: NotificationKind } | null {
  Notifications.clearLastNotificationResponse();
  const path = response?.notification.request.content.data?.path;
  if (!response || typeof path !== 'string' || response.notification.request.identifier === lastOpened) return null;
  lastOpened = response.notification.request.identifier;
  return { path, kind: kindOf(response.notification) };
}

// Donar de baixa el mòbil d'un compte i registrar-lo per al següent no es poden creuar
let queue: Promise<unknown> = Promise.resolve();
const inOrder = <T,>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

let registered: string | undefined;
const register = (uid: string, known?: string) => inOrder(async () => {
  const token = known ?? (await Notifications.getDevicePushTokenAsync()).data as string;
  if (registered === `${uid}:${token}`) return;
  await AsyncStorage.setItem(OWNER_KEY, uid);
  await NotificationsService.registerDevice(uid, token);
  registered = `${uid}:${token}`;
});

if (isSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function permission() {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return granted ? 'granted' : canAskAgain ? 'askable' : 'blocked';
}

export const devicePush: PushRepository = {
  isSupported,
  permission: async () => (isSupported ? permission() : 'blocked'),
  async ask() {
    if (!isSupported) return false;
    // Sense canal, Android 13 no ensenya la pregunta
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: i18n.t('notifications.title'), importance: Notifications.AndroidImportance.HIGH });
    const state = await permission();
    return state === 'granted' || (state === 'askable' && (await Notifications.requestPermissionsAsync()).granted);
  },
  register: (uid) => register(uid),
  onTokenChange(uid, onError) {
    if (!isSupported) return () => undefined;
    const subscription = Notifications.addPushTokenListener(({ data }) => { register(uid, data as string).catch(onError); });
    return () => subscription.remove();
  },
  forget: () => inOrder(async () => {
    if (!isSupported || !(await AsyncStorage.getItem(OWNER_KEY))) return;
    registered = undefined;
    await Notifications.unregisterForNotificationsAsync();
    // `require` i no `import`: sense el mòdul natiu (web, Expo Go), importar-lo ja falla
    const { deleteInstallations, getInstallations } = require('@react-native-firebase/installations');
    await deleteInstallations(getInstallations());
    await Notifications.dismissAllNotificationsAsync();
    await AsyncStorage.removeItem(OWNER_KEY);
  }),
  takeOpened: () => (isSupported ? open(Notifications.getLastNotificationResponse()) : null),
  onOpened(listener) {
    if (!isSupported) return () => undefined;
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const opened = open(response);
      if (opened) listener(opened);
    });
    return () => subscription.remove();
  },
  onReceived(listener) {
    if (!isSupported) return () => undefined;
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const kind = kindOf(notification);
      if (kind) listener(kind);
    });
    return () => subscription.remove();
  },
  getSettings: (uid) => NotificationsService.getSettings(uid),
  updateSettings: (uid, changes) => NotificationsService.updateSettings(uid, changes),
};
