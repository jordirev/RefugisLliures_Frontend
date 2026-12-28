# Flux 3 — Perfil, avatar, configuració, idioma i esborrat de compte

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/profile`): `ProfileScreen`, `ProfilePhotoScreen` (la foto rodona i gran amb la pantalla de sota difuminada, o enfosquida abans d'Android 12, que no sap difuminar; s'hi arriba des del perfil i des d'«Editar el perfil»), `SettingsScreen`, `EditProfileScreen`, `LanguageScreen`, `NoticesScreen`, `ChangeEmailScreen`, `ChangePasswordScreen`, `DeleteAccountScreen`, `HelpScreen`, `AboutScreen`.
- «Avisos de moderació» només surt al perfil si n'hi ha algun, vist o no.
- **Hooks**: `useProfileSummary`, `useNotices`.
- **Primers passos** (`FirstSteps`): un perfil nou hi té tres accions sota «Les meves propostes»: triar preferits (mapa), penjar una foto i explicar una nit (totes dues, des de la cerca). Un preferit o una foto marquen el pas com a fet. Amb el primer refugi visitat, «Últims refugis» n'ocupa el lloc; també desapareix amb una experiència, una reforma feta, una proposta (de qualsevol estat) o un avís de moderació, i si una visita, experiència o proposta espera connexió. No surt fins que totes les dades han arribat, ni si alguna falla (`isNew` a `useProfileSummary`). Per veure'l amb dades de prova: `?dades=buit` **[FET]**.
- «**Per enviar**» (`UnsentScreen`) només surt si hi ha alguna cosa pendent a la [bústia de sortida](../ARCHITECTURE.md#sense-connexió). Si alguna ha fallat, la pestanya porta el punt vermell.
- **Sense connexió** el perfil ensenya l'última còpia (nom, foto si és a la memòria cau, xifres, propostes i últims refugis) i ho diu. És a `services/profileCopy.ts`: dues entrades d'AsyncStorage, amb l'`uid`, sense correu ni claus. S'actualitza amb cada resposta del servidor i s'esborra en tancar la sessió **[FET]**.
- **L'avatar només es canvia a `ProfilePhotoScreen`**, sense retall previ: la foto o la càmera ensenyen «Triar una altra foto» i «Treure la foto», i tocar fora tanca primer les opcions. Triar-ne una la puja a l'instant, sense passar per «Desar». Treure-la es pot desfer durant 5 s (`useMyPhoto`, amb `useUndoableRemoval`); si abans que caduqui se'n tria una altra, l'esborrat pendent s'anul·la, perquè `DELETE …/avatar/` no diu quina foto esborra i s'enduria la nova **[FET]**.
- **Sortir d'«Editar el perfil» sense desar** el nom s'atura, tant amb el botó de l'app com amb el del mòbil: surt un avís amb «Sortir sense desar», que marxa en continuar escrivint (`features/shared/useUnsavedChanges.ts`).
- Canviar d'idioma torna a demanar els refugis, perquè les descripcions arriben traduïdes (`Accept-Language` a `apiClient`).
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
- **Aparença** (Configuració): com el mòbil, clara o fosca. És del telèfon, no del compte.
- **Notificacions** (Configuració, només Android): un interruptor per tipus ([flux 13](13-push-notifications.md)).
- **Baixar les meves dades** (Configuració → Informació, `MyDataScreen`): `useDataDownload` demana la còpia al servidor i la desa en PDF, per llegir-la, o en JSON, per portar-la a una altra app (portabilitat, art. 20 RGPD); a Android es tria la carpeta. El PDF el fa `pdf/myDataHtml.ts` i no porta identificadors, enllaços a les fotos, pujades a mitges ni el registre d'accions: ho diu al final i són al JSON. Un apartat nou de la còpia s'hi ha d'afegir a mà. Al JSON les fotos hi són amb enllaços que caduquen al cap d'una hora **[FET]**.
- **Eliminar el compte** també es pot fer des d'`AgeGateScreen`: qui no té l'edat mínima no pot entrar a l'app, però sí esborrar les seves dades **[FET]**.
- **Còpies de seguretat d'Android** desactivades (`android.allowBackup: false`): si no, la còpia del perfil i la bústia de sortida anirien a Google Drive. Cal una build nova.
- **Correu i contrasenya** surten sempre a Configuració, també amb un compte de Google. Van directes a Firebase: amb el nostre servidor caigut es poden canviar igualment, i si Firebase els rebutja surt el seu motiu i no l'avís del servidor (`isAuthAnswer`).
- **Proposar un canvi a l'app** (Sobre l'app) obre un correu a `SUPPORT_EMAIL` amb l'assumpte «Proposta de millora» i, al text, el compte de la sessió: el remitent el tria l'app de correu i un `mailto:` no el pot canviar. A sobre hi ha la llicència Creative Commons (`LICENSE`).
- **Idioma**: aranès, català, anglès, castellà, basc, francès, gallec i portuguès, per ordre alfabètic del nom que es veu ([i18n](../architecture/i18n.md)).

## Pantalles i peces
| Funcionalitat | Entrada | Servei / Firebase |
|---|---|---|
| Veure perfil | `src/screens/ProfileScreen.tsx` (`useUser`, `useVisitedRefugesWithDates`) | `GET /api/users/{uid}/`, `GET /api/users/{uid}/visited-refuges/` |
| Avatar | `src/components/AvatarPopup.tsx` + `useMediaUpload` (target `avatar`) | `POST /api/media/upload-intents/` → PUT R2 → `confirm`; `DELETE /api/users/{uid}/avatar/` |
| Confirmació d'edat | `src/screens/AgeGateScreen.tsx` (des d'`AppNavigator`) → `AuthContext.confirmAge` | `PATCH /api/users/{uid}/age-confirmation/` |
| Avisos de moderació | `src/components/ModerationNoticesCard.tsx` al perfil (`useModerationNotices`) | `GET /api/users/{uid}/moderation-notices/` |
| Gestió de denúncies (admin) | `SettingsScreen` → `MediaReportsScreen` | `GET/PATCH /api/admin/media-reports/` |
| Nom d'usuari | `src/screens/EditProfileScreen.tsx:51-91` → `AuthContext.updateUsername` (198-219) | `PATCH /api/users/{uid}/` |
| Email | `src/screens/ChangeEmailScreen.tsx:51-109` → `AuthService.changeEmail` (421-463) | Firebase `reauthenticateWithCredential` + `verifyBeforeUpdateEmail` |
| Contrasenya | `src/screens/ChangePasswordScreen.tsx:82-142` → `AuthService.changePassword` (392-411) | Firebase `reauthenticateWithCredential` + `updatePassword` |
| Idioma | `src/screens/SettingsScreen.tsx:91-101` → `src/components/LanguageSelector.tsx:23-61` | `changeLanguage` + `PATCH /api/users/{uid}/ {language}` |
| Esborrar compte | `src/screens/SettingsScreen.tsx:153-177` → `AuthService.deleteAccount` | `DELETE /api/users/{uid}/` (el backend esborra dades i compte de Firebase) + `signOut` local |

## Diagrama — pujar avatar

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant AP as AvatarPopup
    participant H as useMediaUpload
    participant PK as Picker
    participant BE as Backend
    participant R2 as R2

    U->>AP: Canviar foto
    AP->>H: ensureRightsConfirmed (1 cop per sessió)
    alt build nativa
        AP->>PK: react-native-image-crop-picker (512x512, retall circular)
    else web / Expo Go
        H->>PK: expo-image-picker (només imatges)
    end
    AP->>H: pickAndUpload({target:'avatar', uid}, {imagesOnly, assets})
    H->>H: llista blanca (només imatges) + WebP ≤1024 px
    H->>BE: POST /api/media/upload-intents/ {target:'avatar'}
    H->>R2: PUT URL prefirmada
    H->>BE: POST .../confirm/
    H->>H: invalida ['users','detail',uid]
    AP->>AP: onAvatarUpdated + alerta d'èxit (o motiu de la fallada)
```

## Confirmació d'edat (AgeGateScreen)
- `AppNavigator` retorna `AgeGateScreen` en lloc de l'app si `backendUser.age_confirmed === false` (usuaris anteriors a la feature i de Google). Si el backend no envia el camp (`undefined`), no es bloqueja.
- Validació local (`buildBirthDate`, `isUnderMinAge`); `confirmAge(iso)` → `PATCH /api/users/{uid}/age-confirmation/ {birth_date}` → `age_confirmed = true` al context i invalidació de `['users','detail',uid]`.
- < 16 (local o `403 underage`): missatge `age.underageMessage` i `logout()`.

## Avisos de moderació
- `ModerationNoticesCard` (perfil) llegeix `GET /api/users/{uid}/moderation-notices/` (clau `['users', uid, 'moderationNotices']`) i mostra acció, motiu, declaració de motius, strikes i el correu per recórrer (placeholder a `src/config/legal.ts`). No es mostra si no n'hi ha.

## Diagrama — esborrar compte

El backend esborra **ell mateix** el compte de Firebase Auth dins `DELETE /users/{uid}/` (primer les dades, després el compte). El client **no** crida `user.delete()`.

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant SS as SettingsScreen
    participant AS as AuthService
    participant US as UsersService
    participant BE as Backend
    participant FB as Firebase Auth

    U->>SS: Eliminar compte → confirma (+ contrasenya si és compte email)
    SS->>AS: deleteAccount(password?)
    AS->>FB: reauthenticate (contrasenya o selector de Google)
    AS->>FB: getIdToken()
    AS->>US: deleteUserWithStatus(uid)
    US->>BE: DELETE /api/users/{uid}/
    BE->>BE: 1) esborra dades 2) esborra el compte de Firebase
    alt backend 5xx/xarxa (500 {error, error_id})
        US-->>AS: {ok:false, status}
        AS->>US: reintent automàtic únic (mateix DELETE; idempotent)
        AS-->>SS: si torna a fallar: Error code='delete_failed' (sense signOut local; es pot tornar a provar)
    else 401/403
        AS-->>SS: Error code='delete_unauthorized' (sense reintent; cal tornar a iniciar sessió)
        SS->>U: alerta auth.errors.deleteFailed / deleteUnauthorized
    else 204
        BE-->>US: 204
        AS->>FB: logout(): GoogleSignin.signOut + signOut(auth) local
        FB-->>SS: listener user=null → LoginScreen
    end
```

- `UsersService.deleteUserWithStatus` retorna `{ok, status}` (`status=null` si no hi ha resposta). `AuthService.deleteAccount` reintenta **un cop** (espera `deleteRetryDelayMs`=1500 ms) si 5xx/xarxa: després d'un 500 de Firebase les dades ja són esborrades i el DELETE repetit retorna 204. Mai crida `user.delete()`/`signOut` abans del 204. 401/403 → `delete_unauthorized` sense reintent **[FET]**.
- `SettingsScreen.runDeleteAccount` fa `authErrorKey(error.code)` → `delete_failed` = `auth.errors.deleteFailed` i `delete_unauthorized` = `auth.errors.deleteUnauthorized` (4 locales); l'usuari pot repetir l'acció des del mateix botó **[FET]**.
- Si el backend va bé, el compte de Firebase ja no existeix: el `signOut(auth)` local només serveix per esborrar la sessió persistida. Si fallés, no es llança (el compte ja és esborrat) **[FET]**. `AuthContext.deleteAccount` fa a més `resetSessionRights()`, com el logout **[FET]**.
- La cache de React Query no es buida (igual que al logout, vegeu GOTCHAS) **[FET]**.
- Aquest comportament **requereix el backend amb U7 desplegat**: amb un backend antic el compte de Firebase quedaria viu **[INFERÈNCIA]**. El rollback del registre (`firebaseUser.delete()` a `signUp`) es manté perquè allà el backend no té dades **[FET]**.

## Gotchas i bugs
- **Esborrat de compte**: ja no hi ha estat a mitges al client; si el backend falla, no es toca res i es pot reintentar (abans: backend primer i `user.delete()` des del client podia deixar un compte d'Auth orfe) **[FET]**.
- Idioma enviat en **majúscules** (`'CA'`, `LanguageSelector.tsx:35`) però en minúscules al registre i a Google (`AuthService.ts:82,180`); el lector fa `toLowerCase()` (`AuthContext.tsx:86`) **[FET]**. El backend valida `ca|es|en|fr` **[NO VERIFICAT si accepta majúscules]**.
- Canviar email **no** actualitza res al backend; la branca `BACKEND_UPDATE_FAILED` (`ChangeEmailScreen.tsx:101`) és codi mort **[FET]**.
- Els comptes de Google no tenen contrasenya: «Crear una contrasenya» (`AuthService.createPassword`, `linkWithCredential`), sense tornar a triar el compte. Si Firebase troba la sessió massa antiga (`auth/requires-recent-login`), es renova amb el compte recordat (`signInSilently`), i només si no n'hi ha cap surt el selector; triar-ne un altre no canvia res i dona `auth/user-mismatch`. Per canviar el correu abans n'han de tenir una **[FET]**. La creació s'ha vist funcionar amb un compte real; la renovació silenciosa, **[NO VERIFICAT]**.
- `updateUsername` envia el valor sense `trim()` (`EditProfileScreen.tsx:73`) i no actualitza el `displayName` de Firebase **[FET]**.
- La pujada de l'avatar ara passa per `useMediaUpload` (invalida `['users','detail',uid]`); l'esborrat continua cridant `UsersService.deleteAvatar` directament amb callback de refetch **[FET]**.
- ~~Claus `profile.avatar.expoGo*`~~: ja no s'usen (a Expo Go l'avatar es tria amb `expo-image-picker`).
