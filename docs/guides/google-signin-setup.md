# Guia — Configurar el login amb Google

> Consolida i actualitza les antigues `README/GOOGLE_LOGIN_SETUP.md`, `README/GOOGLE_LOGIN_GUIA_RAPIDA.md` i `README/GOOGLE_LOGIN_RESUM.md` (octubre 2026).
> Prerequisit: [firebase-setup.md](firebase-setup.md). Implementació: [integrations/firebase-auth-google.md](../integrations/firebase-auth-google.md#google-sign-in) i [flows/02](../flows/02-login-logout-session.md).

**Correccions respecte a les guies antigues**: l'app **no** usa `expo-auth-session` ni `expo-crypto` (només `@react-native-google-signin/google-signin`); la configuració és a `app.config.js` (no hi ha `app.json`); el package Android és `com.refugislliures.app`; **no funciona a Expo Go**.

## 1. Activar el proveïdor Google
Firebase Console → *Authentication → Sign-in method* → **Google** → habilita, posa el nom públic i el correu d'assistència → desa. Això crea automàticament un client OAuth **web** a Google Cloud.

## 2. Obtenir el Web Client ID
- Firebase Console → *Authentication → Sign-in method → Google* → *Web SDK configuration* → **Web client ID**, o
- [Google Cloud Console](https://console.cloud.google.com/) (mateix projecte) → *APIs & Services → Credentials* → client OAuth 2.0 de tipus *Web application*.

Té la forma `<número>-<hash>.apps.googleusercontent.com`. Posa'l a `.env`:
```env
FIREBASE_WEB_CLIENT_ID=<web client id>
```
Es passa a `GoogleSignin.configure({ webClientId })` (`src/services/AuthService.ts:142-145`). Ha de ser el client **web**, no l'Android.

## 3. Empremtes SHA de l'app Android
Google només accepta el login si l'empremta del certificat que signa l'APK està registrada a l'app Android de Firebase (package `com.refugislliures.app`).

Keystore de debug (build local):
```bash
keytool -keystore ~/.android/debug.keystore -list -v -alias androiddebugkey   # contrasenya: android
```
```powershell
keytool -keystore $HOME\.android\debug.keystore -list -v -alias androiddebugkey
```
Builds d'EAS: `eas credentials` (o el panell d'Expo) mostra el SHA-1 del keystore que fa servir EAS. Si publiques a Play Store, afegeix també el SHA-1 de *App signing* de Play Console.

Afegeix cada SHA-1 a Firebase → *Project settings → Your apps → Android* i **torna a descarregar** `google-services.json` (o regenera `GOOGLE_SERVICES_JSON_BASE64` a EAS).

Una SHA-1 amb el mateix package només pot ser d'**un** projecte de Google. Si la té un altre, Firebase la desa amb l'avís «ja està en ús», però no en crea el client OAuth i l'entrada falla. Va passar amb la primera clau d'EAS (`63:3E:0D:70…`), que té el projecte antic; per això el 27/12/2026 es va crear la clau `refugis-2026` (`C0:B4:E8:61…`) **[FET]**. Comprova-ho a Google Cloud → *Google Auth Platform → Clientes*: hi ha d'haver un client Android amb la SHA-1 de la build.

## 4. Configuració d'Expo (ja feta)
`app.config.js` ja inclou el plugin `@react-native-google-signin/google-signin`, `android.package` i `android.googleServicesFile`. No cal tocar res si el package no canvia.

## 5. Compilar i provar
```bash
pnpm expo start -c        # recull el nou FIREBASE_WEB_CLIENT_ID
pnpm run android          # build nativa; Expo Go no inclou el mòdul natiu
```
Prova: Login → "Continuar amb Google" → tria compte → entra a l'app.

Checklist:
- [ ] Un usuari nou es crea a Firebase *Authentication → Users* i al backend (`POST /api/users/`).
- [ ] Un usuari existent entra sense crear-se de nou.
- [ ] Cancel·lar el selector no mostra error (`SIGN_IN_CANCELLED` → `LOGIN_CANCELLED`).
- [ ] Logout i nou login funcionen.

## 6. Comportament esperat
- No cal verificar l'email: Google ja el dona per verificat.
- Usuari nou al backend amb `username` = `displayName` de Google, o la part abans de `@` del correu, o `'Usuari'`; `language: 'ca'` fix (es pot canviar a Settings). Si la creació al backend falla, només es registra al log (vegeu [TECH_DEBT M10](../TECH_DEBT.md)).
- La foto de Google és a `firebaseUser.photoURL`, però l'app no la fa servir com a avatar.
- El logout fa `GoogleSignin.signOut()` (configurant abans el client: després d'una arrencada amb sessió restaurada no ho està i el signOut fallava en silenci). `getGoogleIdToken` també el crida abans de `signIn()` perquè sempre aparegui el selector de comptes.

## 7. Solució de problemes
| Error | Causa | Solució |
|---|---|---|
| `DEVELOPER_ERROR` / codi `10` | SHA-1 de la clau que signa l'APK no registrat a Firebase (el més habitual), package diferent o Web Client ID incorrecte | Les builds locals (`pnpm run android`) signen amb `android/app/debug.keystore`, no amb `~/.android/debug.keystore`: registra el SHA-1 d'aquell (`keytool -keystore android/app/debug.keystore -list -v -alias androiddebugkey -storepass android`), baixa el `google-services.json` nou, recompila |
| `GOOGLE_SIGNIN_NOT_AVAILABLE` | Expo Go o build sense el mòdul natiu | `pnpm run android` |
| "No s'ha pogut obtenir l'ID token de Google" | `webClientId` buit o de tipus Android | Revisa `FIREBASE_WEB_CLIENT_ID` i `pnpm expo start -c` |
| `SIGN_IN_REQUIRED` / Play Services | Emulador sense Google Play o `google-services.json` antic | Fes servir una imatge d'emulador amb Play Store; torna a descarregar el JSON i recompila |
| A EAS falla però en local funciona | Falta el client OAuth de la SHA-1 d'EAS, o `FIREBASE_WEB_CLIENT_ID` a l'entorn d'EAS | §3; la variable hi és a `preview` (comprovat dins l'APK, 27/12/2026 **[FET]**) |

## Referències
[Firebase — Google Sign-In](https://firebase.google.com/docs/auth/web/google-signin) · [react-native-google-signin](https://github.com/react-native-google-signin/google-signin) · [Expo — Google authentication](https://docs.expo.dev/guides/google-authentication/)
