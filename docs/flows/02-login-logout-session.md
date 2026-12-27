# Flux 2 — Login (email i Google), sessió, token i logout

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/entry`): `LoginScreen`, `ResetPasswordScreen`, `VerifyEmailScreen`, `AgeGateScreen`.
- **Hooks**: `useEmailVerification`.
- `RootNavigator` tria l'etapa (entrada, edat o app) segons la sessió. Els textos d'error surten al camp o sota el botó.
- Tancar el selector de comptes de Google no ensenya cap missatge: `LOGIN_CANCELLED` no és un error (`authErrorText` torna `null`).
- Si el servidor no crea el perfil en el primer accés amb Google (App Check, límit de peticions o sense connexió), el missatge diu el motiu (`authErrorKey`) i no «S'ha produït un error» **[FET]**.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

## Peces
| Capa | Fitxer |
|---|---|
| Arrel i selecció de pantalla | `App.js:17-90` |
| Pantalla | `src/screens/LoginScreen.tsx` |
| Context | `src/contexts/AuthContext.tsx` |
| Servei | `src/services/AuthService.ts` |
| Client HTTP | `src/services/apiClient.ts` |
| Rol admin | `src/utils/authUtils.ts:7-24` |

## Selecció de l'arbre de pantalles (`App.js`)
- `isLoading` → spinner (L50-56).
- `isAuthenticated || isOfflineMode` → `AppNavigator` (L61-62).
- Si no → `SignUpScreen` o `LoginScreen` segons estat local `showSignUp` (L63-71). Login/SignUp **no** estan dins de cap navigator.
- Si en mode offline torna la connexió, `NetInfo` crida `exitOfflineMode()` (L22-34).

## Diagrama — login email

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant LS as LoginScreen
    participant AC as AuthContext
    participant AS as AuthService
    participant FB as Firebase Auth
    participant L as onAuthStateChanged
    participant US as UsersService
    participant BE as Backend
    participant App as App.js

    U->>LS: email + password
    LS->>LS: NetInfo.fetch() — si offline, ofereix mode offline
    LS->>AC: login(email, password)
    AC->>AS: login
    AS->>FB: signInWithEmailAndPassword
    alt email no verificat
        LS-->>U: alerta (tancar → logout / reenviar verificació → logout)
    end
    FB-->>L: user
    L->>FB: getIdToken()
    L->>US: getUserByUid (fins a 4 intents, 1 s)
    US->>BE: GET /api/users/{uid}/
    L->>AC: setBackendUser, favourite/visitedRefugeIds, changeLanguage(lang)
    AC-->>App: isAuthenticated = true
    App-->>U: AppNavigator (tabs)
```

## Diagrama — petició autenticada i refresc de token

```mermaid
sequenceDiagram
    autonumber
    participant S as *Service
    participant AP as apiClient
    participant AT as authToken
    participant FB as Firebase Auth
    participant BE as Backend

    S->>AP: apiGet/apiPost/...(url)
    AP->>AT: getAuthToken()
    AT->>FB: currentUser.getIdToken(false)
    AP->>BE: fetch amb Authorization Bearer
    alt 401
        AP->>AT: getAuthToken(true)
        AP->>BE: reintent únic
    end
    AP-->>S: Response (el servei decideix si llança o retorna null)
```

## Passos
- **Login email**: `LoginScreen.handleLogin` (67-204) → `AuthService.login` (`AuthService.ts:110-125`). Errors via `authErrorKey` (claus `auth.errors.*`).
- **Google**: `LoginScreen.handleGoogleLogin` (232-262) → `AuthService.loginWithGoogle` (134-203): `@react-native-google-signin/google-signin` (requerit condicionalment, L25-31) amb `webClientId` = variable `FIREBASE_WEB_CLIENT_ID` → `GoogleAuthProvider.credential(idToken)` → `signInWithCredential` → `GET /users/{uid}/` → si no existeix, `POST /users/` amb `language: 'ca'`.
- **Recuperar contrasenya**: `LoginScreen.handleForgotPassword` (264-311) → `sendPasswordResetEmail` (`AuthService.ts:223-230`). Firebase envia el correu (plantilla configurable a la consola, enllaç amb caducitat) i la nova contrasenya s'introdueix a la pàgina allotjada per Firebase, no a l'app; després l'usuari torna a fer login.
- **Reenviar verificació**: des de l'alerta d'email no verificat → `AuthService.resendVerificationEmail` (237-255) i logout.
- **Logout**: `SettingsScreen.tsx:179-204` → `AuthService.logout` = `signOut(auth)` (`AuthService.ts:208-216`); el listener buida l'estat del context (`AuthContext.tsx:102-107`).
- **Token**: `apiClient` (`src/services/apiClient.ts:36-79`) afegeix el Bearer i, en 401, força refresc i reintenta **una** vegada.
- **Admin**: `isUserAdmin()` llegeix `getIdTokenResult().claims.role === 'admin'` (`src/utils/authUtils.ts:7-24`); únic consumidor: `SettingsScreen.tsx:32-38` (mostra l'accés a gestió de propostes).
- **Sense connexió**, si la sessió és oberta s'entra amb el mateix compte de l'últim cop. Si s'havia tancat, «Entrar sense connexió» entra sense sessió, i el que s'escriu queda a nom de l'últim compte (`@refugis_last_uid`): s'envia quan aquest compte torna a entrar, no un altre **[FET]**.
- **Mode offline**: `enterOfflineMode`/`exitOfflineMode` (`AuthContext.tsx:221-239`) deixen entrar a `AppNavigator` sense usuari.

## Gotchas i bugs
- **Qui pot entrar**: `hasVerifiedEmail` (`src/utils/verifiedSession.ts`), a `AuthContext`, `LoginScreen` i `useEmailVerification`. Firebase desmarca `emailVerified` quan s'afegeix una contrasenya a un compte de Google, i tornar a entrar amb Google no ho recupera; per això també val que el correu sigui el mateix del proveïdor `google.com` **[FET]**, vist en un mòbil. El backend no mira `email_verified` **[FET]**.
- **Tornar a entrar el mateix usuari** no fa saltar `onAuthStateChanged` (Firebase només avisa si canvia l'`uid`): `login` i `loginWithGoogle` rellegeixen la sessió en acabar **[FET]**.
- **Google**: abans de cada entrada s'oblida el compte recordat, perquè sempre surti el selector **[FET]**.
- **Pantalla d'entrada**: la capçalera (`EntryHero fill`) ocupa el que sobra; només es desplaça si no hi cap tot (teclat obert, lletra molt gran) **[FET]**.
- **Sessió persistent (resolt)**: `firebase.ts` fa `initializeAuth(app, { persistence: getReactNativePersistence(secureAuthStorage) })`. `secureAuthStorage` (`src/services/secureAuthStorage.ts`) desa l'estat d'Auth (ID token + refresh token, mai la contrasenya) a Android Keystore / iOS Keychain amb `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`), en blocs de 1800 caràcters. En reobrir l'app `onAuthStateChanged` restaura l'usuari i no cal fer login.
- **Caducitat de tokens**: l'ID token dura 1 h; Firebase el renova sol amb el refresh token (`getIdToken()`), i `apiClient` força un refresc en 401. Si el refresh token ja no és vàlid (`auth/user-token-expired`, `user-disabled`, `user-not-found`), `getAuthToken` (`src/services/authToken.ts`) tanca la sessió i l'usuari torna al login. Sense xarxa la sessió es manté.
- **Reautenticació per a accions sensibles**: canviar contrasenya/correu demanen la contrasenya actual; `deleteAccount(password?)` reautentica **abans** d'esborrar res (contrasenya per a comptes email, selector de Google per als de Google). `SettingsScreen` mostra un modal de contrasenya.
- **Logout**: fa `GoogleSignin.signOut()` (errors ignorats) i `signOut(auth)`, que esborra la sessió persistida.
- Quan canvia l'`uid` de la sessió, `AuthContext` fa `queryClient.clear()` i descarta les respostes tardanes del compte anterior; `shell/sessionCleanup.ts` buida l'esborrany de refugi i les cerques recents s'esborren del telèfon **[FET]**.
- Google: usuari backend creat amb `language: 'ca'` fix (`AuthService.ts:180`) i si el `POST` falla només es loggeja (185-189) → usuari sense fila al backend **[FET]**.
- Carrera entre els reintents del listener (3 × 1 s) i el `POST /users/` del flux Google; amb el backend en *cold start* de Render `backendUser` pot quedar `null` **[INFERÈNCIA]**.
- `isUserAdmin` no força refresc del token: un canvi de rol no es veu fins al refresc horari **[FET + INFERÈNCIA]**.
- El refresc de token és només un reintent en 401: no hi ha cua, refresc proactiu ni `onIdTokenChanged` **[FET]** (motivació i límits: [integrations/firebase-auth-google.md](../integrations/firebase-auth-google.md#tokens)).
- Strings hard-coded en català a les alertes offline i de Google (`LoginScreen.tsx:95-105,169-179,236`) **[FET]**.
- Si l'alerta "email no verificat" es tanca amb el botó enrere d'Android, no es fa logout **[INFERÈNCIA]** (`LoginScreen.tsx:116-149` + `CustomAlert` `onRequestClose`).
