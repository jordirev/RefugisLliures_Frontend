# Integració — Firebase App Check

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

Demostra al backend que una petició ve de l'app autèntica i d'un telèfon íntegre, i no d'un script amb una sessió vàlida. No diu qui és l'usuari ni substitueix els permisos.

## Com funciona
1. `apiClient` demana un token a `src/services/appCheck.ts` abans de cada escriptura i de les lectures de moderació (`needsAppCheck`), i l'envia a la capçalera `X-Firebase-AppCheck` **[FET]**. Els serveis no n'han de fer res.
2. L'SDK natiu (`@react-native-firebase/app-check`) l'aconsegueix amb Play Integrity, el desa i el renova quan caduca (1 h) **[INFERÈNCIA]**.
3. El backend l'exigeix només en crear comptes, pujar fotos, publicar, apuntar-se a un refugi i moderar, i només amb `APP_CHECK_MODE=enforce` (`docs/flows/15-app-check.md` del backend).

- Sense token (mala cobertura, més de 10 s d'espera, Expo Go), la petició s'envia igualment i decideix el servidor.
- El rebuig és un 403 `app_check_failed`: `apiClient` el llança com a `ApiError` i les pantalles mostren `contentErrors.appCheckFailed`.
- **Web i iOS no n'envien**: no estan registrades a App Check. Amb `enforce` no hi podran publicar ni moderar.
- `@react-native-firebase/app` es fa servir només per a això; l'autenticació continua amb el JS SDK. És natiu: cal una build nova.

## Consola (27/12/2026)
- Projecte `refugislliures-6934c`, app `com.refugislliures.app`, proveïdor Play Integrity, token d'1 h.
- SHA-256 registrades: la de la clau d'EAS actual (`refugis-2026`) i la de l'antiga. Una build signada amb una altra clau no obté token.
- **Clau d'API d'Android** (Google Cloud → *Credenciales* → «Android key»): només admet les apps de la seva llista, amb paquet i SHA-1. Hi ha la del keystore local i les dues d'EAS. Si hi falta la de la build, App Check falla al primer pas i el logcat (`RNFBAppCheck`) diu `403 Permission denied on the service`; no és cap problema del telèfon ni de Play Integrity **[FET]**. La SHA-1 de la configuració de Firebase és una altra llista: afegir-la allà no l'afegeix aquí.
- `PLAY_RECOGNIZED` desmarcat i «Integritat del dispositiu» com a mínim, perquè l'app encara no és a Google Play.
- **«Enforce» de la consola, desactivat**: només afecta els serveis de Firebase, no el nostre backend.

**En publicar a Google Play:** afegeix la SHA-256 de *App signing* a App Check i la SHA-1 a la configuració del projecte **i a la clau d'API d'Android**, sense treure les d'EAS. Quan els usuaris ja la baixin de Google Play, marca `PLAY_RECOGNIZED`.

## Token de proves
**Tota prova en local amb una development build ha de portar aquest token** (també en diem token de desenvolupador o *debug token*).

Una build local no la signa EAS i Play Integrity no l'accepta. En desenvolupament (`__DEV__`) l'app fa servir un token de proves fix, el mateix que serveix per a Postman:
1. Firebase → App Check → Apps → menú `⋮` de l'app Android → *Administrar tokens de depuració* → *Afegir* → *Generar token*. Copia'l abans de desar: després no es torna a ensenyar.
2. Al `.env` de l'ordinador: `FIREBASE_APP_CHECK_DEBUG_TOKEN=<token>`.

**Amb el mòbil per USB:** `pnpm run android` i, si Metro ja estava obert, `pnpm expo start -c`. L'ordinador ha de signar amb la clau que admet la clau d'API d'Android ([GOTCHAS #47](../GOTCHAS.md)). Sense el token al `.env`, el SDK en genera un d'aleatori i l'escriu al logcat (`DebugAppCheckProvider`); no val fins que es dona d'alta.

**Des de Postman o un script:** afegeix també `FIREBASE_ANDROID_APP_ID` al `.env` (Configuració del projecte → app Android → *ID de l'app*). `node getAppCheckToken.js` escriu la capçalera, que val 1 h.

**No entra a les builds de producció:** `appCheck.ts` només el llegeix rere `__DEV__`, i Metro treu aquella branca. Comprovat exportant el paquet d'Android amb un token fals: hi és amb `--dev` i no sense **[FET]**. No el posis a les variables d'EAS: un perfil `development` sí que l'inclouria.

El token de proves és **secret**: qui el té se salta App Check. Mai al repositori ni amb el prefix `EXPO_PUBLIC_`, que el posaria dins de l'app.
