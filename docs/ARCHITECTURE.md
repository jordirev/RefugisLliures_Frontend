# Arquitectura del frontend

> Llegenda: **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa. Vegeu [README](README.md).

## 1. Stack
| Peça | Detall | Font |
|---|---|---|
| Framework | Expo SDK ~58 (expo ~58.1.5), React Native 0.88.2, React 19.3, Strict TypeScript API de RN (tipus `*Instance` per als refs), Hermes v1 per defecte, New Architecture i edge-to-edge obligatoris | `package.json`, `app.config.js:36` |
| Llenguatge | TypeScript 6 a `src/` (`App.js`, `index.js` en JS); `tsconfig.json` fixa `strict: false` i `types: ["jest","node"]` | `tsconfig.json` |
| Navegació | React Navigation 7 (native-stack + pestanyes pròpies amb `TabRouter`, `createKeptTabs.tsx`) | `src/shell/navigation/` |
| Interfície | Sistema de disseny propi amb tokens; Reanimated 4 per al moviment, Gesture Handler per als gestos | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) |
| Estat del servidor | TanStack React Query 5 | `src/config/queryClient.ts` |
| Estat de sessió | React Context (`AuthContext`) | `src/contexts/AuthContext.tsx` |
| Auth | Firebase JS SDK 12 + Google Sign-In natiu | `src/services/firebase.ts`, `src/services/AuthService.ts` |
| Backend | REST a Render (URL a `src/config/api.ts`) | [integrations/backend-api.md](integrations/backend-api.md) |
| Mitjans | `expo-image` (cache per clau + blurhash), `expo-image-manipulator` (WebP 2048 px), `react-native-compressor` (vídeo, natiu), pujada amb URL PUT prefirmada | `src/services/MediaUploadService.ts`, `src/hooks/useMediaUpload.ts`, [flows/09](flows/09-refuge-photos-gallery.md) |
| Mapa | Leaflet dins `react-native-webview` | [integrations/maps-leaflet-tiles.md](integrations/maps-leaflet-tiles.md) |
| i18n | i18next + react-i18next, ca/es/en/fr, fallback `ca` | `src/i18n/index.ts`, [architecture/i18n.md](architecture/i18n.md) |
| Tests | Jest 30 (preset `@react-native/jest-preset`, fixat a la versió exacta de react-native), Testing Library 14 (`@testing-library/react-native` + `test-renderer`), MSW, emulador Firebase Auth | `jest.config.js`, `jest.config.e2e.js` |
| Build | EAS (Android), GitHub Actions, SonarCloud, Codecov | [integrations/eas-ci-tooling.md](integrations/eas-ci-tooling.md) |

## 2. Estructura
```
index.js                en desenvolupament, substitueix global.fetch per fetchWithLog; registra App
App.js                  exporta src/shell/App
app.config.js           config Expo + injecció de Firebase (extra) i google-services.json
src/
  shell/                App.tsx (proveïdors) i navigation/ (RootNavigator, TabsNavigator, rutes tipades, enllaços)
  design-system/        tokens, icones, primitives i components comuns (docs/DESIGN_SYSTEM.md)
  features/<àrea>/      entry, map, refuge, saved, renovations, profile, proposals, moderation
    index.ts            porta d'entrada: el que fan servir les altres àrees
    screens/ components/ i hooks façana (useRefugeSheet, useSavedLists, useRenovationDetail...)
  features/shared/      el que fan servir diverses àrees (refugeView, outbox, useSavedRefuge...)
  repositories/         types.ts (contractes), http/ (API i dispositiu), mock/ (dades de prova), index.ts (tria)
  hooks/                use*Query.ts (React Query) + useMediaUpload, useFavourite, useTranslation
  services/             *Service.ts (classes estàtiques), apiClient, fetchWithLog, firebase, dto/, mappers/
  models/index.ts       interfícies de domini (Location = refugi, User, Renovation, ...)
  contexts/AuthContext.tsx · config/queryClient.ts · i18n/ · utils/
  __tests__/            unit_tests/, integration/ (MSW i app/, amb els repositoris de prova), E2E/
docs/                   aquesta documentació (índex a docs/README.md)
```

## 3. Capes
```
Screen → hook façana de l'àrea → hook use*Query (React Query) → repositori (contracte)
                                                                 ├ http/ → *Service → apiClient → fetchWithLog → Backend
                                                                 └ mock/ → dades en memòria
```
| Capa | Contracte | Exemple |
|---|---|---|
| Pantalla | Pinta i navega. Cap color, cap servei, textos amb `t()` | `src/features/refuge/screens/RefugeScreen.tsx` |
| Façana | Ajunta les consultes i accions d'una pantalla en un sol objecte | `src/features/refuge/useRefugeSheet.ts` |
| Hook de dades | `queryKey` + repositori; les mutacions invaliden claus a `onSuccess` | `src/hooks/useRenovationsQuery.ts` |
| Refugis baixats | `withDownloads` embolcalla les lectures d'un refugi: mana el servidor i, si no contesta, surt la còpia | `src/repositories/downloads.ts` |
| Repositori | Interfície per domini; torna **models**, mai DTO, i **llança** en error | `src/repositories/types.ts` |
| Servei | HTTP i codis d'error; torna DTO | `src/services/RenovationService.ts` |
| Mapper | Funció pura DTO→model | `src/services/mappers/RenovationMapper.ts` |

- **Funcions pures a part**: filtres, cerca, dates, esborranys i textos de propostes viuen fora dels components (`features/map/filters.ts`, `features/proposals/refugeDraft.ts`...) i tenen tests propis.
- **Sense backend**: `EXPO_PUBLIC_USE_MOCKS=1 pnpm start --web` (vegeu [guides/getting-started.md](guides/getting-started.md)).
- **Funcions que depenen de la versió del backend**: `capabilities` a `repositories/types.ts`. Posar-hi `false` les amaga de tota l'app.

Patrons aplicats amb diagrames: [architecture/design-patterns.md](architecture/design-patterns.md).

## 4. Navegació
- **Una sola pila** (`src/shell/navigation/RootNavigator.tsx`) amb tres etapes segons la sessió: entrada, confirmar l'edat i app. No hi ha overlays per estat ni finestres emergents: cada cosa és una pantalla i «enrere» sempre hi funciona.
- **Pestanyes**: Mapa, Desats, Reformes i Perfil (`TabsNavigator.tsx`).
- **Rutes i paràmetres**: `RootStackParamList` a `navigation/types.ts`. A les pantalles, `useAppNavigation()`.
- **Adreces**: `navigation/linking.ts`, que descarta els enllaços amb un id o un dia sense el format correcte, i els que no porten el que la pantalla necessita (`REQUIRED`) o porten una opció que no existeix (`CHOICES`): s'obre la pantalla principal; al web cada pantalla es pot obrir directament.
- React Navigation 7: `navigate` a una ruta que ja és a la pila no torna enrere; usa `popTo(...)`.
- Bloqueig d'«enrere»: `usePreventRemove` mentre s'espera el servidor i entre els passos de «Refugi nou».

## 5. Estat
| Tipus | On | Notes |
|---|---|---|
| Sessió (Firebase user, backendUser, ids preferits/visitats, mode offline) | `AuthContext` | Listener `onAuthStateChanged`. Si hi ha còpia del perfil al telèfon (`services/profileCopy.ts`), surt a l'instant i `GET /users/{uid}/` l'actualitza després; si no, s'espera el servidor, amb 3 reintents |
| Dades del servidor | React Query | `staleTime` 9 min, `gcTime` 15 min, `retry` 2, mutacions `retry` 0 (`queryClient.ts:20-33`) |
| Preferències | AsyncStorage | idioma `@refugis_app_language`, cache de mapes |
| UI | estat local de components | |

Claus de query: registre `queryKeys` (`src/config/queryClient.ts:39-67`) per a refuges, users, renovations, proposals; la resta (experiences, doubts, refugeVisits, refugeMedia) i molts hooks usen arrays literals **[FET]**.

### Sense connexió
Amb el servidor caigut és el mateix cas: `serverStatus.isUnreachable()` (a les pantalles, `useIsCutOff`) és cert si falta internet o si el servidor no respon. Es llegeixen les còpies del telèfon i el que s'escriu espera.
Tot el que s'escriu passa per `sendOrQueue(job, enviar)` (`src/features/shared/`): envia ara o ho desa a la **bústia de sortida** (`outbox.ts`, AsyncStorage `@refugis_outbox`).
- **Què hi entra**: dubtes, respostes, experiències, fotos i vídeos, apuntar-se a una nit, refugi visitat, preferits, correccions i refugis nous. Un tipus nou s'afegeix a `OutboxJob`, a `senders` i a `unsent.kind` de les 5 locales.
- **Què no**: la foto de perfil, editar el text d'una experiència, reformes, denúncies, el perfil i tot el que elimina.
- **Quan es desa**: si no s'hi pot arribar, si `fetch` falla (`ApiError` amb `code: 'network'`, que posa `apiClient`), si torna un error que no és un 4xx i `/api/health/` confirma que està caigut, o si el servidor no contesta en 11 segons. Les fotos van per `useSendMedia`, sense aquest límit: una pujada es dona per tallada quan passa 30 segons sense avançar.
- **Quan s'envia**: en obrir l'app o tornar-hi, en recuperar la connexió, quan el servidor torna, en entrar amb el compte i cada minut mentre en quedi. Cal que l'app sigui oberta. La `Idempotency-Key` evita que es dupliqui.
- **Fotos i vídeos**: `enqueue` en fa una còpia a `documents/per-enviar` (`mediaRepository.keep`), perquè Android pot buidar la memòria cau; si no hi caben tots, no es desa res i es diu. Es pugen d'un en un i es desa el progrés: després d'un tall continua pel que faltava. Si ja s'havia pujat i no se sap si s'ha publicat, només es torna a confirmar (`uploadId`), i el servidor no el duplica. Una foto rebutjada es queda marcada i no atura la resta. Una experiència amb fotos es converteix en una feina `media` quan el text ja és al servidor. Les còpies s'esborren en publicar-se; les del que s'ha descartat, en tornar a obrir l'app, perquè es pugui desfer.
- **Còpies del selector**: `expo-image-picker` copia l'original a la memòria cau, amb la ubicació a dins si en té, i no l'esborra mai. `devicePhotos.prepare` el treu un cop comprimit i `discard` el treu si no s'enviarà; la resta (la versió comprimida i els vídeos) la treu `mediaRepository.clearPicked` en obrir l'app, en tancar la sessió i en eliminar el compte (`src/shell/sessionCleanup.ts`).
- **No bloqueja**: mentre es puja un vídeo es pot continuar escrivint. Només hi ha una passada d'enviament alhora.
- **No es perd res**: un tall no compta com a intent; una caiguda del servidor, tampoc, duri el que duri; un rebuig (4xx) o cinc errors amb el servidor en marxa deixen l'entrada marcada (`failed`) amb el motiu, i s'avisa.
- **Llistes que no carreguen**: `networkMode: 'always'` fa que una petició sense connexió falli de seguida, en lloc de quedar en pausa i semblar una llista buida. `ErrorState` diu si no hi ha connexió, si el servidor no respon o si només ha fallat allò. A Desats i a Perfil, `usePatience` ho torna a demanar sense dir res i només avisa al cap de 20 segons (`PATIENCE`), o de seguida si ja se sap que el servidor no respon o si no hi ha connexió. Sense el perfil no se sap quins refugis són de qui ha entrat: Desats ho tracta com a no carregat, no com a buit. El mapa es veu sempre: si no arriba la llista, hi surten els refugis baixats i, a la dreta de «en llista», un botó rodó per tornar-ho a demanar (`RetryButton`), sol a la cantonada si no n'hi ha cap de baixat; mentre es carreguen, el botó marxa i els baixats es queden al mapa. Què falla ja ho diu la franja; si no és el servidor ni la connexió, ho diu un missatge en tornar a fallar.
- **Servidor caigut**: `serverStatus` mira cada petició d'`apiClient`. Si en falla una, torna un 5xx o triga més de 20 segons, demana `/api/health/`. Si diu que no està bé, o calla dues vegades seguides amb internet segur (`NetInfo.refresh`), `ConnectionFrame` posa una franja vermella a dalt de totes les pantalles. Es torna a comprovar cada 15 segons; quan respon, la franja marxa i es demana de nou el que havia fallat.
- **Sense connexió**: la mateixa franja, en ambre i amb el wifi ratllat, diu què es pot fer amb sessió, sense sessió o abans d'entrar. És l'únic avís general: les pantalles no en posen cap més. `useIsOffline` també és cert amb wifi però sense internet.
- **Zones**: en baixar una zona del mapa també es desa la fitxa de cada refugi, amb 5 fotos (`ZONE_PHOTOS`). Vegeu `docs/flows/04-favourite-visited.md`.
- **El que no es pot desar**: `SubmitButton` ho diu amb un avís (`state.errorOffline`, o `state.errorText` si és el servidor) si l'enviament no hi pot arribar, i deixa la pantalla com estava.
- **Un refugi sense còpia pròpia**: si és en una zona de la qual només hi ha el mapa, la fitxa ensenya el que hi venia (tipus, altitud, places, estat i coordenades) i ho diu (`downloads.noteMap`). El seu mapa petit (`StaticMap`) agafa les peces de la zona desada quan no les pot baixar.
- **On es veu**: `UnsentCards`, al refugi, a «Les meves propostes» i a Perfil › «Per enviar», amb botons per tornar-ho a provar i descartar.
- **Progrés**: mentre `flush` envia, `uploading()` (`useUploading`) diu què s'està pujant, per quina cosa va i el percentatge. Cada foto compta com una cosa. És només a la memòria: no canvia el que hi ha desat. Un fitxer es queda al 95 % fins que el servidor confirma que l'ha publicat.
- **Targeta flotant** (`UploadCard`, posada per `RootNavigator`): surt a les pestanyes, a la fitxa del refugi i a «Les meves propostes» mentre s'envia la cua, i 3 segons més si s'ha pujat tot. No surt als formularis, a l'emergència ni sense connexió. El que ocupa va per `FloatingSpaceContext` (`useScreenInsets().floating`), perquè el mapa i les llistes de les pestanyes li deixin lloc. Tocar-la obre «Per enviar».
- **«Per enviar»** (`UnsentScreen`): el que es puja ara, el que és a la cua en l'ordre en què sortirà i el que ha fallat. Tocar un element porta a la pantalla on surt (`placeOfUnsent`, a `unsentJobs.ts`); un tipus nou de feina també s'hi ha d'afegir.
- **De qui és**: del compte que ho va escriure. Sense sessió, de l'últim que havia entrat; si no n'hi havia entrat cap, del primer que entri. En eliminar el compte, s'esborra.

## 6. Autenticació i autorització (resum)
- Token: `getAuthToken()` (`src/services/authToken.ts`) = `auth.currentUser.getIdToken()`; `apiClient` l'afegeix i reintenta un cop en 401 (`src/services/apiClient.ts`). També posa `Idempotency-Key` a cada `POST`.
- Admin a la UI: `useIsAdmin()` decideix si es veuen les opcions d'administració. **L'autorització real és al backend.**
- Propietat (editar/eliminar experiències, dubtes, fotos, renovations) només es comprova **visualment** comparant `uid`s.
- Detall: [flows/02](flows/02-login-logout-session.md), [integrations/firebase-auth-google.md](integrations/firebase-auth-google.md).

## 7. Convencions
- **Comentaris: per defecte, cap** (criteri de [`no-comments`](https://github.com/cursor/plugins/blob/main/pstack/skills/no-comments/SKILL.md), de Lauren Tan). El nom, el tipus o un test expliquen el codi. Només es queden els que diuen el que el codi no pot dir: un comportament imposat per una dependència, plataforma o protocol, el contracte d'una API, una llicència o un enllaç que explica una restricció. Una restricció pròpia va a un tipus, a un test o a `docs/GOTCHAS.md`. Els que queden, en català.
- **Idioma**: missatges d'error dels serveis en **català**; identificadors en anglès; UI via i18n (amb excepcions hard-coded, vegeu [TECH_DEBT](TECH_DEBT.md); detall a [architecture/i18n.md](architecture/i18n.md)).
- **Noms**: pantalles `XScreen.tsx` amb export amb nom; serveis `XService` classe estàtica; hooks `useX` / `useXQuery.ts`; DTO `XDTO`; mapper `mapXFromDTO`.
- **Models** mantenen snake_case del backend (`creator_uid`, `ini_date`); el refugi és `Location`.
- **Missatges**: `useSnackbar()`; els errors d'un formulari, al costat del camp. Cap finestra emergent.
- **Logs**: només en desenvolupament (`fetchWithLog` hi registra totes les peticions); `shell/quietRelease.ts` els fa callar a l'app publicada.
- **Estils**: només tokens ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)).

## 8. Excepcions al patró [FET]
| Excepció | On |
|---|---|
| Serveis que retornen `null`/`false` en lloc de llançar | `UsersService.ts` (el repositori HTTP ho torna a convertir en error, `orFail`), `RefugisService.getRefugiById`, `RenovationService.getRenovationById` |
| Hooks que sempre llancen (deprecats) | `useCreateRefuge/useUpdateRefuge/useDeleteRefuge` (`useRefugesQuery.ts`) |
| `fetch` directe | `MapCacheService.ts` |

## 9. Tests
- App nova: `integration/app/screens.test.tsx` obre totes les pantalles amb els repositoris de prova i falla si falta un text; `integration/app/behaviour.test.tsx` cobreix bloquejar en confirmar, desfer i els errors. S'hi arriba amb `testHelpers/renderScreen.tsx`. Funcions pures a `unit_tests/features`, regles d'arquitectura a `unit_tests/design-system`, claus de text a `unit_tests/i18n/keys.test.ts`.
- Unitaris: `src/__tests__/unit_tests/{components,screens,hooks,services,mappers,i18n,utils,endpoints}` (molts amb snapshots a `__snapshots__/`). `jest.setup.js` mocka `BackHandler` amb `jest.spyOn` sobre l'API pública de `react-native` (sense mocks de `react-native/Libraries/*`) i mocka globalment `react-native-compressor`, `expo-image`, `expo-image-manipulator`, `expo-image-picker`, `expo-file-system` (`File`/`Directory`/`Paths`) i `expo-file-system/legacy` (només `createUploadTask`).
- Testing Library 14: `render`, `renderHook`, `fireEvent.*`, `rerender` i `act` són asíncrons (`await render(...)`, `await fireEvent.press(...)`). Només hi ha elements host (`container`/`root`; sense `UNSAFE_*`); per cercar per component s'usa `src/__tests__/testHelpers/findByType.ts`. Els snapshots usen `toJSON()` del nou renderer.
- Integració: `src/__tests__/integration/{components,screens,services}` amb MSW (inclou el flux intent→PUT→confirm, `services/MediaUpload.integration.test.tsx`) (`setup/mswServer.ts`, `mswHandlers.ts`) i mocks de Firebase (`setup/firebaseMocks.ts`).
- E2E: `src/__tests__/E2E/auth.e2e.test.ts` contra l'emulador d'Auth (`firebase.json`).
- Duplicats: `src/__tests__/services`, `src/__tests__/hooks`, `src/__tests__/services/mappers` repeteixen tests de `unit_tests/` **[FET]**.
- Comandes: `pnpm test`, `pnpm run test:unit`, `pnpm run test:integration`, `pnpm run test:coverage`, `pnpm run test:e2e`.
- CI executa `pnpm run test:coverage -u` → **actualitza snapshots** i no detecta regressions visuals **[FET]**.

## 10. Gotchas / què NO fer
Llista completa: [GOTCHAS.md](GOTCHAS.md). Top 5:
1. No retornis `null` en errors dels serveis: llança, o les mutacions no faran rollback.
2. No cridis serveis de mutació des de la UI sense hook: perdràs les invalidacions.
3. La cache de React Query es buida en canviar de compte; el que desis en un altre lloc l'has de netejar tu.
4. No confiïs en comprovacions de propietat/admin de la UI: el backend és qui autoritza (i té forats, vegeu docs del backend).
5. Afegeix cada text a les quatre locales.

## 11. Deute tècnic
Llista completa per severitat: [TECH_DEBT.md](TECH_DEBT.md).
