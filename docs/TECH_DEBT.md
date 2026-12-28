# Deute tècnic detectat

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
> Inventari. Resolts per la feature `images` (octubre 2026): M4, M5, B12, part de B3, B5 i B7 (marcats ~~ratllats~~). B14 (docs antigues de `README/` que descrivien comportament inexistent) està **resolt**: la carpeta s'ha eliminat i el contingut vàlid s'ha migrat a `docs/` (octubre 2026).

## Redisseny (desembre 2026)
Les files d'aquest document que citen `src/screens` o `src/components` parlen de codi esborrat; es conserven per saber què s'havia trobat.

Resolts: **A2** (el repositori HTTP converteix els `null`/`false` d'`UsersService` en error), **A4**, **A5**, **A6** (falta provar-ho en un telèfon), **M1**, **M2**, **M3**, **M7**, **M14**, **M18**, **M19**, **B6** a les pantalles, **B10**, **I2**, **I3**, **I6** (llibreria treta). També **A7** (la cache es buida quan canvia el compte), **B2** (l'app publicada no registra res) i **B11**. A la neteja del codi (26/12/2026): **B4**, **B8**, **I9** (el token és a `src/services/authToken.ts`), **R1** i el codi mort que hi havia apuntat.

| # | Deute nou | On | Severitat |
|---|---|---|---|
| R2 | L'app demana `visited_on` i `/text-reports/`, que el backend té a [#96](https://github.com/jordirev/RefugisLliures_Backend/pull/96) i [#97](https://github.com/jordirev/RefugisLliures_Backend/pull/97) però **no estan desplegats** (23/12/2026). **No publicar l'app abans que el backend**: la data es perdria sense cap error i denunciar un text fallaria. `capabilities` permet tornar-ho a amagar | `src/repositories/http/index.ts` | Alt |
| R3 | Descarregar zones del mapa demana moltes tiles seguides a OpenTopoMap (uns 20-60 MB per zona), i les seves condicions ho limiten | `src/services/MapCacheService.ts` | Mitjà |
| R4 | L'avatar es puja sense retallar-lo abans | `src/features/profile/screens/ProfilePhotoScreen.tsx` | Baix |
| R5 | Animacions, gestos i mapa només provats al navegador | — | Mitjà |
| R6 | `UsersService` torna `null`/`false` i el repositori en fa un error sense codi: la bústia de sortida no hi reconeix `rate_limited` i gasta un intent | `src/repositories/http/index.ts` (`orFail`) | Baix |
| R7 | Rebutjar una proposta ja revisada (409) dona un `Error` sense codi: el missatge `already_reviewed` no surt mai amb el servidor real | `src/services/RefugeProposalsService.ts` (`rejectProposal`) | Baix |
| R8 | `pnpm audit` (27/12/2026) troba 117 avisos, 3 de crítics (`shell-quote`, `cross-spawn`, `websocket-driver`). Cap dels paquets afectats entra al JavaScript d'Android (comprovat amb el *source map* de `expo export`; `semver` hi és en una versió no afectada): són eines d'Expo, React Native i `firebase-tools`. A la part nativa, el catàleg de React Native demana `okio` 2.9.0 (GHSA-w33c-445m-f8w7, fallada amb un gzip mal format); **[NO VERIFICAT]** quina versió queda a l'APK | `pnpm-lock.yaml` | Baix |
| R9 | Expo avisa que Gradle 9.4.1 (el que porta la plantilla d'Expo SDK 58) té [GHSA-586q-8676-p43g](https://github.com/gradle/gradle/security/advisories/GHSA-586q-8676-p43g). No ens afecta: només hi ha risc amb *precompiled script plugins*, i cap dependència nostra té `buildSrc` ni aplica `kotlin-dsl` (comprovat el 27/12/2026). La versió corregida és la 9.9.4; esperar que la porti Expo, i tornar-ho a mirar si s'afegeix un connector amb `kotlin-dsl` | plantilla d'Expo | Baix |

## Alt (funcionalitat trencada o dades incorrectes)
| # | Problema | Evidència | Tipus |
|---|---|---|---|
| A2 | Errors de serveis d'usuari reportats com a èxit (preferits, visitats, perfil, idioma): retornen `null`/`false`, sense rollback | `src/services/UsersService.ts:50-61,112-123,209-227,245-255,309-327,345-355`; `src/hooks/useFavourite.ts:40,47`; `src/hooks/useVisited.ts:40,47`; `src/components/LanguageSelector.tsx:37-49` | FET |
| ~~A3~~ | ~~Esborrar compte: backend primer, sense reautenticació → compte de Firebase orfe~~ **Resolt** (octubre 2026, backend U7): reautentica i el backend esborra dades i compte de Firebase; el client no crida `user.delete()`. Cal desplegar-ho alhora que el backend | `src/services/AuthService.ts` (`deleteAccount`) | FET |
| A4 | Errors de proposta amb "coord" al missatge es mostren com a **èxit**; errors d'eliminació silenciats | `src/components/RefugeForm.tsx:515-541`, `src/components/AppNavigator.tsx:98-108` | FET |
| A5 | `condition = 0` substituïda per heurística (`||` en lloc de `??`) | `src/services/mappers/RefugiMapper.ts:111` | FET |
| A7 | Cache de React Query no es buida al logout → dades per usuari (p. ex. `is_visitor`) visibles al següent usuari | cap `clear/removeQueries` a `src/`; `src/hooks/useRefugeVisitsQuery.ts:20` | FET + INFERÈNCIA |

## Mitjà
| # | Problema | Evidència | Tipus |
|---|---|---|---|
| M1 | Marcadors antics quan un filtre retorna 0 resultats | `src/components/LeafletWebMap.tsx:54` | FET |
| M2 | Ruta inexistent `'RefugeDetails'` | `src/screens/EditRefugeScreen.tsx:70` | FET |
| M3 | Errata de ruta `RefromDetail`, tipada com `'RenovationDetail'` | `src/components/AppNavigator.tsx:211`, `src/screens/RenovationDetailScreen.tsx:40` | FET |
| ~~M4~~ | ~~Pujada/esborrat de fotos sense hook~~ **Resolt**: `useMediaUpload` + `useDeleteRefugeMedia` amb `invalidateMediaQueries` | `RefugeDetailScreen.tsx:542-599`, `QuickActionsMenu.tsx:165-225`, `PhotoViewerModal.tsx:156-164`; hooks sense ús a `src/hooks/useRefugeMediaQuery.ts` | FET |
| ~~M5~~ | ~~URL incorrecta `/refugis/{id}/media/`~~ **Resolt** (`/refuges/`, mapeja `MediaItem`) | `src/services/RefugeMediaService.ts:59` | FET |
| M6 | Refresc de propostes d'admin escriu a una clau diferent de la viva | `src/hooks/useProposalsQuery.ts:51-59` vs `14-19` | INFERÈNCIA |
| M7 | Hook condicional | `src/screens/ProposalsScreen.tsx:66-68` | FET |
| M8 | EditRenovation 409 obre la renovation equivocada | `src/screens/EditRenovationScreen.tsx:112-117` | FET |
| M9 | `materials_needed` no es pot buidar; >500 caràcters bloqueja sense missatge | `src/components/RenovationForm.tsx:232-234,277-278` | FET |
| M20 | `age_not_confirmed` en una escriptura (visites, reformes, dubtes) només mostra un missatge; no es força `backendUser.age_confirmed = false` perquè aparegui l'AgeGate (igual que a les pujades) | `src/utils/apiErrorMessage.ts` | FET |
| M21 | El codi 403 d'«expulsat» en unir-se a una reforma no està verificat; `joinRenovation` assumeix `expelled` per a qualsevol 403 sense `user_blocked`/`age_not_confirmed` | `src/services/RenovationService.ts` (`joinRenovation`) | INFERÈNCIA |
| M10 | Usuari Google creat amb idioma fix `ca`; fallada de creació al backend només loggejada | `src/services/AuthService.ts:180,185-189` | FET |
| M11 | Idioma en majúscules/minúscules inconsistent; idioma del wizard de registre no persistit | `LanguageSelector.tsx:35`, `AuthService.ts:82`, `SignUpScreen.tsx:73` | FET |
| M12 | Canvi d'email no sincronitzat al backend; canvi d'email/contrasenya oferts a usuaris Google | `AuthService.ts:392-463`, `SettingsScreen.tsx:103-115` | FET |
| M13 | Carrera entre listener d'auth (3×1 s) i creació d'usuari al backend | `src/contexts/AuthContext.tsx:53-110` | INFERÈNCIA |
| M14 | Closure obsoleta en ids de preferits/visitats | `useFavourite.ts:29,40,47`, `useVisited.ts:29,40,47` | FET |
| M15 | `.sort()` in-place sobre arrays de cache | `useUsersQuery.ts:391`, `useRefugesQuery.ts:46` | FET |
| M16 | `getRefugiById` / `getRenovationById` converteixen errors en `null` (sense retry ni missatge útil) | `src/services/RefugisService.ts:18-29`, `src/services/RenovationService.ts:82-85` | FET |
| M17 | CI actualitza snapshots (`-u`) | `.github/workflows/main.yml:33` | FET |
| M18 | Atribució de tiles desactivada | `src/components/LeafletWebMap.tsx:214` | FET |
| M19 | `CustomAlert` es tanca després de l'`onPress` (alertes encadenades perdudes); ~~alertes amagades amb la galeria oberta~~ (resolt: `CustomAlert` fora del bloc condicional) | `src/components/CustomAlert.tsx:35-42`, `RefugeDetailScreen.tsx:704-1195` | FET |

## Baix
| # | Problema | Evidència |
|---|---|---|
| B1 | ~~URL del backend duplicada a cada servei~~ (resolt); continua sense config per entorn | `src/config/api.ts` |
| B2 | `fetchWithLog` actiu en producció i llegeix tots els cossos | `index.js:4-17`, `src/services/fetchWithLog.ts:33-45` |
| B3 | `queryKeys` no usat de manera consistent (~~clau `['user', uid]` del visor~~ resolta) | `src/hooks/useRenovationsQuery.ts`, `useRefugeVisitsQuery.ts`, `PhotoViewerModal.tsx:109` |
| B5 | Helpers duplicats (detecció de vídeo, icones de serveis) | `RefugeDetailScreen.tsx:70,250-263`, `GalleryScreen.tsx:35`, `PhotoViewerModal.tsx:44`, `RefugeBottomSheet.tsx:13`, `UserExperience.tsx:39`, `RefugeForm.tsx:550-563` |
| B6 | Strings hard-coded (català/anglès) fora d'i18n | `LoginScreen.tsx:95-105,169-179,236`, `OfflineMapManager.tsx`, `RefugeOccupationModal.tsx:186`, serveis |
| B7 | Claus i18n inexistents | `signup.errors.usernameTooShort`, `proposals.errorLoading`, `refuge.gallery.permissionDenied`, `profile.avatar.expoGo*`, `createRefuge.pressToEdit` (en) |
| B9 | `POST /users/` envia `email` que el backend no espera | `src/services/UsersService.ts:11-16` |
| B10 | Termes i condicions no acceptats ni registrats | `src/components/TermsAndConditionsModal.tsx:187-200` |
| B11 | `Linking.openURL` sense `catch` | `RenovationDetailScreen.tsx:112`, `RenovationCard.tsx:46` |
| ~~B12~~ | ~~Opcions de picker incoherents~~ **Resolt**: picker únic a `useMediaUpload` | `ExperiencesScreen.tsx:148,157`, `UserExperience.tsx:154`, `RefugeDetailScreen.tsx:559` |
| B13 | Tests duplicats en dues carpetes | `src/__tests__/services` vs `src/__tests__/unit_tests/services` (també `hooks`, `mappers`) |
| B15 | La pujada nativa encara usa `expo-file-system/legacy` `createUploadTask`; migrar quan l'API nova tingui pujada amb progrés | `src/services/MediaUploadService.ts` (`putFile`) |

## Nou deute detectat (feature `images`)
| # | Problema | Evidència | Severitat |
|---|---|---|---|
| I1 | Correus de contacte de denúncies/privacitat són placeholders | `src/config/legal.ts` | Mitjà (bloqueja publicació) |
| I2 | Overlays d'`AppNavigator` amagats amb `display:none` per mostrar `ReportMedia`/`MediaReports` (solució provisional fins a unificar overlays i pila) | `src/components/AppNavigator.tsx` (`ROUTES_ABOVE_OVERLAYS`) | Baix |
| I3 | Esborrat d'avatar encara sense hook (crida `UsersService.deleteAvatar` directament) | `src/components/AvatarPopup.tsx` | Baix |
| I4 | Sense mòdul natiu de compressió (Expo Go/web) els vídeos es pugen sense recomprimir | `src/services/MediaUploadService.ts` (`compressVideo`) | Baix |
| ~~I7~~ | ~~`react-test-renderer` obsolet~~ **Resolt**: tests migrats a `@testing-library/react-native` 14 amb `test-renderer` (render/fireEvent/act asíncrons) | `package.json`, tests | FET |
| I5 | En mode offline no hi ha `backendUser`: l'AgeGate no s'aplica fins que hi ha connexió | `src/components/AppNavigator.tsx` | Baix |
| I8 | TypeScript 6 activa `strict` per defecte: `tsconfig.json` el fixa a `false` per mantenir el comportament anterior. Activar-lo implica arreglar ~50 errors de nul·labilitat a `src/` i ~70 als tests | `tsconfig.json` | Baix |
| I10 | **Resolt** (25-12-2026): un enviament que es repeteix perquè se'n va perdre la resposta ja no crea duplicats. L'app envia `Idempotency-Key` i el servidor la reconeix ([backend-api](integrations/backend-api.md)). Provat contra producció amb dubtes i la connexió tallada | — | — |

## Codi mort / sense ús
`npx knip` el busca. A 26/12/2026 no hi queden fitxers de l'app ni claus de text sense ús; els `scripts` i la configuració que marca sí que es fan servir.
