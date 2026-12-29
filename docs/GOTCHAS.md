# Gotchas / què NO fer

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

## Interfície (desembre 2026)
> Els punts d'aquest document que citen `src/screens`, `src/components`, `CustomAlert`, `RefromDetail` o `ROUTES_ABOVE_OVERLAYS` parlen de la interfície anterior, que ja no és al codi.

- **NO escriguis colors, mides de lletra ni ombres a una pantalla**, ni cridis un servei: tokens i repositoris. Un test ho comprova.
- **NO posis `animationName` dins de `StyleSheet.create`**: Reanimated avisa per consola i l'animació no va. Va a un `const motion` a part.
- **NO facis esperar el servidor amb un `Button`**: `SubmitButton` és qui bloqueja la pantalla i posa el límit de 15 segons.
- **El que fa «Desfer» ha de ser a la pantalla, no a la targeta**: quan es toca, la targeta ja no hi és i el seu estat és vell (`useRestoreSaved`).
- **Posa `collapsable={false}` a una `View` que canvia d'opacitat o d'accessibilitat i té fills**, si la pantalla es pot tancar en aquell moment. Android la crea o la treu segons aquests estils i mou els fills de pare; si `react-native-screens` ja els està animant, l'app peta amb «child already has a parent». Va passar en publicar fotos, al botó de confirmar.
- **NO esperis `getCurrentPositionAsync` per ensenyar la ubicació**: el GPS pot trigar uns quants segons. `locate()` ensenya l'última posició coneguda i després l'afina.
- **NO facis servir `hasServicesEnabledAsync` per rendir-te just després del diàleg d'encendre la ubicació**: Android encara pot respondre que és apagada. A `deviceLocation.ts`, si s'ha acceptat el diàleg es continua buscant, i el temps del diàleg no compta com a temps de cerca.
- **Als tests de pantalla, importa `testHelpers/renderScreen` abans que cap pantalla**: és qui substitueix els repositoris i els textos.

## Serveis i xarxa
1. **NO retornis `null`/`false` per amagar errors HTTP.** `UsersService` ho fa (`src/services/UsersService.ts:50-61,112-123,209-227,...`) i provoca que les mutacions reportin èxit i no facin rollback **[FET]**. Llança un `Error` amb `status`.
2. **NO facis `fetch` directe** al backend: usa `apiGet/apiPost/...` de `src/services/apiClient.ts` (token + reintent 401). Excepcions actuals: `MapCacheService.ts:326`.
3. **NO fixis `Content-Type` amb `FormData`**: deixa que RN posi el boundary. Per a fotos/vídeos **no** facis multipart: usa `useMediaUpload` (URL PUT prefirmada).
3b. **El PUT a la URL prefirmada de R2 no ha de passar per `apiClient`** ni portar `Authorization`; envia exactament les `headers` de l'intent (el `Content-Type` i la mida estan signats) (`MediaUploadService.putFile`) **[FET]**.
4. L'URL del backend és **només** a `src/config/api.ts` (`API_BASE_URL`): importa-la, també als tests, i no la tornis a escriure enlloc. No hi ha manera d'apuntar a un backend local per configuració **[FET]**.
5. `fetchWithLog` només registra en desenvolupament; a l'app publicada passa la petició tal qual i `src/shell/quietRelease.ts` fa callar `console` **[FET]**. Tot i així, no escriguis correus ni respostes senceres al registre.
5b. **NO posis un id tal qual dins d'una adreça**: `pathId(id)`, i `pathSegment(clau)` per a les claus de fitxer (`src/services/apiPath.ts`). Un id pot venir d'un enllaç que ha escrit algú altre **[FET]**.
6. Codifica els paràmetres de query (`encodeURIComponent`); `ExperienceService.ts:49` i `DoubtsService.ts:40` no ho fan **[FET]**.

6b. Si el servidor rebutja un token acabat de refrescar, `rejectedSession.ts` ho recorda i `apiClient` no torna a refrescar ni React Query a reintentar (`queryClient.ts`). Un compte d'un altre projecte de Firebase feia desenes de peticions **[FET]**.

## React Query
7. **NO cridis serveis de mutació directament des de la UI**: passa per un hook amb invalidacions. Fotos/vídeos/avatar: `useMediaUpload`; esborrat: `useDeleteRefugeMedia`; invalidacions comunes a `src/hooks/mediaInvalidation.ts`. Queda pendent l'esborrat d'avatar (`AvatarPopup`) **[FET]**.
8. Crida `mutate()` amb el **tipus exacte** que espera `mutationFn` (bug resolt a `useDeleteRenovation`: ara es passa `{ id, refugeId }`) **[FET]**.
9. Usa el registre `queryKeys` (`src/config/queryClient.ts`); claus divergents dupliquen dades. (`PhotoViewerModal` ja usa `useUser` → `['users','detail',uid]`.)
10. **NO facis `.sort()` in-place** sobre arrays que vénen de la cache o de props (`useUsersQuery.ts:391`, `useRefugesQuery.ts:46`) **[FET]**.
11. Quan canvia el compte, `AuthContext` buida tota la cache **[FET]**. El que desis fora de React Query (AsyncStorage, variables de mòdul) no: posa l'`uid` a la clau i neteja-ho a `src/shell/sessionCleanup.ts` o a `features/shared/accountData.ts`.
12. Si una mutació canvia comptadors de l'usuari al backend (fotos, experiències, renovations), invalida `['users','detail']`.

## React / hooks
13. **NO cridis hooks condicionalment** (`ProposalsScreen.tsx:66-68`), dins `try/catch` (`EditRefugeScreen.tsx:35-43`) ni dins render-props de `Tab.Screen` (`TabsNavigator.tsx:70-84`) **[FET]**.
14. Usa `setState` funcional quan el nou valor depèn de l'anterior (`useFavourite.ts:40,47` no ho fa) **[FET]**.
15. *(Retirat: parlava de `CustomAlert`, esborrat amb la interfície anterior.)*
16. Revisa el nom de ruta exacte: `RefromDetail` (renovation) és el registrat; `EditRefugeScreen.tsx:70` navega a `'RefugeDetails'`, que no existeix **[FET]**.
16b. React Navigation 7: `navigate('X')` cap a una ruta ja existent a la pila **ja no** retrocedeix (v6 sí). Per mantenir-ho, usa `navigation.popTo('Settings')`, `popTo('RefromDetail', params)` o `navigate('MainTabs', { screen }, { pop: true })`. Els `Navigator` necessiten `id={undefined}` pel desajust de tipus `native` 7.5.1 / `core` 7.24 **[FET]**.

## Auth i seguretat
17. La UI **no és una barrera de seguretat**: botons d'eliminar/editar i el mode admin depenen de comparacions locals de `uid` i de paràmetres de ruta. El backend és qui autoritza **[FET]**.
17b. Una pantalla que aprova, rebutja o esborra envia l'id del que **ensenya**, no el de la ruta, i les d'administració no pinten res de la cache fins que `useAdminState()` diu que és admin **[FET]**.
18. La sessió Firebase **és persistent** (Keystore/Keychain via `secureAuthStorage`): no guardis tokens ni contrasenyes en cap altre lloc; les accions sensibles han de reautenticar (vegeu `AuthService.deleteAccount`).
19. `isUserAdmin()` no força refresc del token: un rol nou no es veu immediatament **[FET]**.
20. **NO llegeixis ni imprimeixis** `.env`, `google-services.json` ni `GoogleService-Info.plist`. Només s'esmenten noms de variables (`.env.example`).
21. Abans d'operacions sensibles de Firebase (`user.delete()`, `updatePassword`), cal **reautenticar**; `deleteAccount` reautentica i després delega l'esborrat al backend (`DELETE /users/{uid}/` esborra dades i compte de Firebase); el client no crida `user.delete()` i només fa `signOut` local **[FET]**. No hi tornis a afegir `user.delete()`: amb el backend nou fallaria (compte inexistent).

## i18n i textos
22. Afegeix cada clau a **les quatre** locales (`src/i18n/locales/{ca,es,en,fr}.json`). Hi ha claus que falten i es mostren crues (`proposals.errorLoading`) **[FET]**.
23. **NO posis textos d'usuari als serveis** (avui molts llancen missatges en català que la UI mostra directament) **[FET]**.
24. Canvia l'idioma amb el helper `changeLanguage` de `src/i18n/index.ts` (desa a AsyncStorage), no amb `i18n.changeLanguage` directe (`SignUpScreen.tsx:73`) **[FET]**.
25. L'idioma al backend s'envia en minúscules (`'ca'`) al registre però en majúscules des de Settings (`LanguageSelector.tsx:35`) **[FET]**: tria'n un.

## Errors mostrats com a èxit
26. **NO filtris errors per text** per decidir si és èxit: `RefugeForm.tsx:515-541` mostra èxit si el missatge conté "coord" **[FET]**.

## Mapa
27. El mapa sense connexió es baixa per zones (`config/mapZones.ts`) i funciona al web amb dades de prova, però **no s'ha provat en un telèfon** **[NO VERIFICAT]**.
28. L'efecte que injecta marcadors ignora llistes buides (`LeafletWebMap.tsx:54`) **[FET]**.

## Mitjans (feature `images`)
32. **Valida abans d'enviar**: només fotos i vídeos de la llista blanca (MIME **i** extensió, `MediaUploadService.validateAsset`); obre el picker amb `mediaTypes: ['images','videos']` (avatar `['images']`). Mai forcis el MIME **[FET]**.
33. Mostra `<RightsDeclarationModal {...rightsModalProps} />` a qualsevol pantalla que usi `useMediaUpload`; si no, la promesa de `pickMedia` queda penjada esperant la declaració **[FET]**.
34. Un `<Modal>` sempre queda per sobre de la pila: **tanca'l abans de `navigate`** (p. ex. visor → `ReportMedia`). Les rutes que han de tapar els overlays d'`AppNavigator` s'han d'afegir a `ROUTES_ABOVE_OVERLAYS` **[FET]**.
35. Renderitza mitjans amb `MediaImage`/`MediaThumbnail` (expo-image, `cacheKey` = clau R2, `blurhash`): una `Image` amb la URL prefirmada no aprofita mai la cache perquè la URL canvia **[FET]**.
36. `react-native-compressor` és un mòdul natiu: requereix build EAS/dev client; el codi el carrega amb `require` i, si no hi és, puja el vídeo original. Si la compressió d'una foto o d'un vídeo falla, el fitxer **no es puja**: l'original pot dur la ubicació **[FET]**. Als tests està mockejat a `jest.setup.js` (també `expo-image`, `expo-image-manipulator`, `expo-image-picker`).
37. Els codis d'error (`age_not_confirmed`, `user_blocked`, `not_owner`, `underage`, `expelled`) es llegeixen de l'`ApiError.code`, mai del text **[FET]**. Les escriptures de visites, reformes i dubtes (`POST`/`PATCH`) poden respondre 403 amb `user_blocked`/`age_not_confirmed`: el servei ha de llançar `ApiError` (`buildApiError`) i la UI usar `submitErrorText` (`src/utils/apiErrorMessage.ts`) en lloc de `error.message` **[FET]**.
37b. `RenovationDTO.group_link` és **opcional**: el backend l'omet a qui no és creador/participant/admin i a les reformes d'un creador esborrat. No facis `.trim()`/`.startsWith()` sense comprovar-lo **[FET]**.

## Tests i CI
29. CI fa `pnpm run test:coverage -u`: **els snapshots s'actualitzen sols** i mai fallen a CI (`.github/workflows/main.yml:33`) **[FET]**. Revisa snapshots en local.
30. Hi ha tests duplicats a `src/__tests__/services` i `src/__tests__/unit_tests/services` (i `hooks`, `mappers`): actualitza tots dos o elimina'n un **[FET]**.
31. `@env` es mapeja a `__mocks__/env.js` als tests: afegeix-hi qualsevol variable nova.
32. RNTL 14 usa `test-renderer` (no `react-test-renderer`, obsolet): la línia de `test-renderer` ha de coincidir amb la minor de React (1.3 per a React 19.3). `babel-preset-expo` és devDependency perquè jest el necessita hoisted **[FET]**.
33. TypeScript 6 activa `strict` per defecte i buida `types`; `tsconfig.json` fixa `strict: false` (el mode anterior; amb `strict` sortirien ~50 errors a `src/` fora de tests) i `types: ["jest","node"]` (sense això els tests perden els globals de jest) **[FET]**.
34. `StyleSheet.absoluteFillObject` s'ha eliminat dels tipus de RN 0.85: usa `StyleSheet.absoluteFill` **[FET]**.
35. RN 0.85 mou el preset de jest a `@react-native/jest-preset` (devDependency; `jest.config.js` el referencia) **[FET]**. La seva versió ha de ser **exactament** la de `react-native` (ara 0.88.2, sense `~`/`^`); si no, `pnpm install` avisa que les versions no encaixen. Cal pujar-les juntes en cada canvi de RN **[FET]**.
36. No facis imports ni `jest.mock` profunds de `react-native/Libraries/*` (ex. `BackHandler`, `Linking`): amb l'Strict TypeScript API de RN 0.87+ no són API suportada. Usa `jest.spyOn(require('react-native').BackHandler, ...)` / `jest.spyOn(Linking, ...)`. `BackHandler.removeEventListener` ja no existeix **[FET]**.
37. Refs: amb RN 0.88 `ScrollView`/`TextInput`/`View` són funcions, no classes: tipa els refs amb `ScrollViewInstance`, `TextInputInstance`, `ViewInstance` (exportats per `react-native`), no amb `useRef<ScrollView>` **[FET]**.
38. Jest 30 reescriu la capçalera dels `.snap` en la primera execució; `jest.config.e2e.js` ha d'usar el preset `@react-native/jest-preset` **[FET]**.
39. `expo-file-system` 58: `File.write()` és asíncron (cal `await`; els dobles de test han de retornar promeses) **[FET]**.
40. Builds natives locals a **Windows**: amb RN 0.88 / `react-native-safe-area-context` 5.10 les rutes dels `.o` de CMake superen 260 caràcters (`ninja: error: ... Filename longer than 260 characters`). Cal (1) activar els camins llargs de Windows (admin: `Set-ItemProperty HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem LongPathsEnabled 1`) i (2) compilar amb CMake ≥ 3.31 (ninja ≥ 1.12; el 3.22.1 per defecte d'AGP porta ninja 1.10, que no admet camins llargs): instal·la `cmake;3.31.6` a l'SDK d'Android i força la versió als mòduls natius amb un init script **global** de Gradle a `%USERPROFILE%\.gradle\init.d\cmake-long-paths.gradle` que, només a Windows, fa `androidComponents.finalizeDsl { a -> a.externalNativeBuild.cmake.version = '3.31.6' }` a tots els projectes amb el plugin `com.android.application`/`com.android.library`. Ha de ser a `init.d` (Gradle l'aplica sol): passat amb `-I` no s'aplica a `pnpm run android`, i aleshores falla amb `ninja: error: mkdir(CMakeFiles/...): No such file or directory` (p. ex. a `react-native-nitro-modules`). `subst` a l'arrel d'una unitat **no** funciona (l'autolinking d'Expo no troba `package.json`). EAS (Linux) no es veu afectat **[FET]**.
41. RNTL 14: `render`, `renderHook`, `fireEvent.*`, `rerender`, `unmount` i `act` són **asíncrons**: sempre `await` (`await render(<X/>)`, `await fireEvent.press(el)`, `await act(() => ...)`) i el test/callback ha de ser `async`. Un `await` oblidat no falla: l'assert s'executa abans de l'actualització. No usis `forEach(async ...)` per prémer elements: usa `for...of` **[FET]**.
42. RNTL 14 només veu elements **host** (View, Text...): `UNSAFE_root`, `UNSAFE_getBy*`, `findAllByType` i `update` han desaparegut. Usa `container`/`root` i, per cercar per component, l'ajudant `src/__tests__/testHelpers/findByType.ts` (`findAllByType(container, TouchableOpacity)`), que retorna l'host més extern; les seves `props` són les de l'host, no les del component **[FET]**.
43. `GET /refuges/` **sense filtres només dona `id`, `name`, `coord` i `geohash`**; amb qualsevol filtre dona el refugi sencer, però un filtre d'altitud o places exclou els que no en tenen. Per a la llista completa fes servir `RefugisService.getAllRefugis()` (`src/services/allRefuges.ts`), que ajunta les dues respostes **[FET]**.
44. expo-image: el `blurhash` va a `placeholder`, mai dins de `source`. A `source`, descodifica la foto a 16 × 16 píxels i es veu pixelada **[FET]**.
45. Un `StyleSheet.create` amb colors al nivell del mòdul no canvia de mode: ha d'anar dins de `themed((colors) => ...)` i llegir-se amb `useThemed` **[FET]**.
46. Amb l'app de vora a vora, Android no aparta la finestra del teclat: `Screen` ho fa amb `KeyboardAvoidingView` (`padding`). No hi afegeixis cap altre marge **[FET]**.
47. `expo prebuild` posa una clau de proves pròpia a `android/app/debug.keystore`, que no és la de l'ordinador: l'APK no s'instal·la sobre l'anterior (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) i Google Sign-In falla, perquè el seu SHA-1 no és a Firebase. Després de cada prebuild: `cp ~/.android/debug.keystore android/app/debug.keystore` **[FET]**.
48. Una `View` que només fa de contenidor desapareix a Android (s'aplana), i el `zIndex` dels seus fills passa a competir amb els germans del pare. A `createKeptTabs`, la pestanya activa (`zIndex: 1`) tapava la barra de navegació; al web no es veu. Si a dins hi ha `zIndex`, el contenidor porta `collapsable={false}` i `zIndex: 0` **[FET]**.
49. Una transició de Reanimated s'atura mentre React pinta, i `left`, `right` o `width` fan recalcular la mida a cada fotograma: una peça que es mou just quan canvia la pantalla va a batzegades. Es mou amb `transform` i l'`Animated` natiu (`SlidingPiece`) **[INFERÈNCIA]**.
50. A Android, el `marginBottom` del `contentContainerStyle` d'un `ScrollView` o `FlatList` no allarga el que es pot desplaçar: el final queda sota la barra del sistema, i al web no es veu. El lloc de més va sempre com a `paddingBottom` (`Body` ja ho fa) **[FET]**.
51. Els noms dels camps de lloc enganyen: a `Location`, **`region` és el municipi** (Benasque, Laruns) i **`departement`, la zona gran** (Ariège, Aragón, Andorra). Per ensenyar-ho, `placeOf` (de més concret a menys) **[FET]**.
52. En un HTML per a `expo-print` (`features/shared/pdf`), tot el text de la gent passa per `esc()` i les imatges van a dins en base64 (iOS no llegeix fitxers locals). No hi facis servir `linear-gradient` amb transparència: hi ha lectors de PDF que no el pinten i el títol queda il·legible; vegeu `shade()` a `refugeSheetHtml.ts` **[FET]**.
53. Un `FlatList` només sap on són les files que ja ha pintat: `scrollToIndex` lluny es queda curt. Cal `getItemLayout`, amb `RowHeights` si les files tenen alçades diferents **[FET]**.
54. La barra de tres botons d'Android és mig transparent: el que es desplaça s'hi veu passar per darrere. Un `ScrollView` o `FlatList` que no sigui un `Body` i arribi fins a baix porta `marginBottom: systemBar` (de fora) i `scrollEnd` o `tabScrollEnd` al `paddingBottom` (de dins), tots de `useScreenInsets()`. Amb un `Footer` no cal `marginBottom`, però sí sumar `useFooterSpace()` al `paddingBottom`, perquè el peu queda a sobre del contingut **[FET]**, al codi.
55. **Lliscar amb el dit i pintar alhora va a batzegades**: Reanimated para els seus canvis mentre React pinta. `usePageSwipe` avisa (`onChange`) quan la pàgina ja és a lloc, no en aixecar el dit, i dins de `SwipedProvider` els `Press` esperen 100 ms a respondre, perquè la targeta de sota el dit no s'encongeixi a cada passada **[INFERÈNCIA]**.
56. A Android, si una `View` rodona passa de fons transparent a un color sense tornar-se a muntar, perd les puntes i surt quadrada. `DayMark` ho evita amb una `key` que canvia amb el color **[FET]**, vist en un Samsung A55.
57. expo-image desa a disc les il·lustracions de l'app pel seu número de recurs, que canvia quan s'afegeixen fitxers natius, i només les oblida si canvia el `versionCode`. En instal·lar a mà una versió sobre una altra amb el mateix `versionCode`, unes surten en lloc de les altres (Tancat amb la imatge d'Orri): puja'l a `android/app/build.gradle` abans de cada `assemble` **[FET]**.
58. Al mòbil, `flex: 1` fa que la mida de partida sigui 0 i guanya a `width`, encara que després es posi `flexGrow: 0` i `flexBasis: 'auto'` (Yoga, `processFlexBasis`). Al web no passa, i per això la prova al navegador no ho ensenya: les opcions de `SegmentedControl` hi van quedar amuntegades. Fes servir `flex` o `width`, no tots dos **[FET]**.
59. Android tria el color del fons de la barra del sistema segons el mode **del mòbil** quan s'obre l'app: amb el mòbil en fosc i l'app en clar, quedava grisa. `App` hi posa `NavigationBar` (expo-navigation-bar) amb el mode de l'app, com amb `StatusBar`.
60. `Photo` són dues imatges, i no una que canvia de font: en passar de la miniatura a la completa, expo-image ensenyava el fons un instant a Android **[FET]**, vist en un Samsung A55.
61. App Check depèn de la clau que signa l'app: una build signada amb una clau que no és a la consola (SHA-256 a App Check, SHA-1 a la clau d'API d'Android) no obté token, i amb el backend en `enforce` no pot publicar. Web, iOS i Expo Go tampoc ([firebase-app-check.md](integrations/firebase-app-check.md)).
62. Hermes, el motor d'Android, no té `Intl.PluralRules`; Node i el navegador sí, i per això cap test ho veia. El singular i el plural els decideix `pluralRule` (`src/i18n/index.ts`), igual a tot arreu **[FET]**: l'ajust anterior per al portuguès es cridava a si mateix sense parar i l'app petava en obrir-se.
63. L'`id` d'una zona de `src/config/mapZones.ts` no es pot canviar: és el que recorda, a cada telèfon, què hi ha baixat **[FET]**. Cap test ho comprova.
64. `src/config/protectedAccounts.ts` i `PROTECTED_ACCOUNT_UIDS` del backend han de tenir els mateixos comptes: qui impedeix esborrar-los és el servidor (403 `protected_account`), i l'app només n'amaga el botó **[FET]**.
65. Si canvia què fa l'app amb les dades, cal canviar el text i la data de `TermsScreen` a tots els idiomes.
66. `import './src/shell/quietRelease'` ha de ser el primer d'`index.js`: el que s'importi abans pot escriure al registre del telèfon a l'app publicada **[FET]**.
67. Les notificacions obren una ruta de `linking.ts` que escriu el backend: canviar-la aquí i no allà deixa l'avís sense pantalla ([flux 13](flows/13-push-notifications.md)). I `expo-notifications` es toca només des de `devicePush.ts`: qui escolta els avisos a part els obriria dues vegades.
68. Una dada personal nova, un proveïdor nou o un termini nou també van a `docs/legal/compliment-rgpd.ca.md` (registre d'activitats), a més del text de la pantalla (#65). El que es desi al telèfon ha de caure en tancar la sessió (#11).
69. `tools:replace="android:allowBackup"` (`ownAllowBackup`, `app.config.js`) és imprescindible: una llibreria de `react-native-compressor` hi posa `true` i, sense això, la build d'Android falla en ajuntar els manifests **[FET]**. La CI no compila Android: un canvi natiu s'ha de provar amb una build.
70. Android atura els temporitzadors de JavaScript quan l'app és en segon pla: el que s'hagi d'enviar «d'aquí a uns segons» s'ha d'enviar en rebre `background` (`startSendingRemovals`), o es perd si el sistema tanca l'app.
