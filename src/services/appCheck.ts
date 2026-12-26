/**
 * Firebase App Check: un token que demostra al backend que la petició ve de l'app autèntica en un telèfon íntegre
 * (Play Integrity). El backend l'exigeix en crear comptes, pujar fotos, publicar i moderar.
 *
 * El SDK natiu el desa i el renova sol. Una build de desenvolupament fa servir el token de proves del `.env`
 * (docs/integrations/firebase-app-check.md), que Metro treu de les de producció: només es pot llegir rere `__DEV__`.
 */
import { Platform } from 'react-native';
import { FIREBASE_APP_CHECK_DEBUG_TOKEN } from '@env';

export const APP_CHECK_HEADER = 'X-Firebase-AppCheck';

/** Les úniques lectures que en demanen són les de moderació; les altres no s'han d'esperar a tenir-lo. */
export const needsAppCheck = (method: string | undefined, url: string) =>
  (method ?? 'GET') !== 'GET' || /\/(admin|moderation-notices)\//.test(url);

/** Amb mala connexió no es pot esperar per sempre: s'envia sense, i decideix el servidor. */
const TIMEOUT_MS = 10_000;

let ask: (() => Promise<{ token: string }>) | null | undefined;

/** Null on no hi ha App Check: web, iOS (encara no registrada a Firebase) i Expo Go (sense el mòdul natiu). */
function connect() {
  if (Platform.OS !== 'android') return null;
  try {
    // `require` i no `import`: sense el mòdul natiu, importar-lo ja falla
    const { getToken, initializeAppCheck, ReactNativeFirebaseAppCheckProvider } = require('@react-native-firebase/app-check');
    const provider = new ReactNativeFirebaseAppCheckProvider({
      android: __DEV__ ? { provider: 'debug', debugToken: FIREBASE_APP_CHECK_DEBUG_TOKEN } : { provider: 'playIntegrity' },
    });
    const appCheck = initializeAppCheck(undefined, { provider, isTokenAutoRefreshEnabled: false });
    return () => getToken(appCheck);
  } catch (error) {
    console.warn('[appCheck] No disponible:', error);
    return null;
  }
}

/** El token d'App Check, o null si no se'n pot aconseguir cap. No llança mai. */
export async function getAppCheckToken(): Promise<string | null> {
  if (ask === undefined) ask = connect();
  if (!ask) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS); });
    return (await Promise.race([ask(), late])).token || null;
  } catch (error) {
    console.warn('[appCheck] Sense token:', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
