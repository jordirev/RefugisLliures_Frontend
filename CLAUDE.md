# CLAUDE.md — RefugisLliures Frontend

App mòbil Expo / React Native (TypeScript) per consultar refugis lliures: mapa, detall, fotos, experiències, dubtes, ocupació, reformes ("renovations") i propostes de canvi revisades per admins.
Documentació detallada a [`docs/`](docs/README.md). Llegenda: **[FET]** / **[INFERÈNCIA]** / **[NO VERIFICAT]**.

## Stack
- Expo SDK ~58 (expo ~58.1.5), React Native 0.88.2, React 19.3, Jest 30, TypeScript 6 (Strict TypeScript API de RN per defecte) (Hermes v1 per defecte; `expo/fetch` és el `fetch` global; New Architecture i edge-to-edge obligatoris). Node ≥ 22.13 (CI usa 22.x). Android via EAS; no hi ha `ios/`.
- Reanimated 4 (animacions CSS) i Gesture Handler. React Navigation 7 (native-stack + pestanyes pròpies, `createKeptTabs`, navigators tipats amb `RootStackParamList`); TanStack React Query 5; Context per a la sessió.
- Firebase Auth (JS SDK) + Google Sign-In natiu; App Check natiu (`src/services/appCheck.ts`, `apiClient` l'envia a les escriptures i a la moderació); notificacions push a Android (`expo-notifications`, `src/repositories/http/devicePush.ts`); backend REST a Render (URL a `src/config/api.ts`).
- Mapa: Leaflet dins `react-native-webview` (tiles OpenTopoMap/OSM; Leaflet empaquetat a `src/vendor/leaflet`, sense CDN: RGPD).
- i18n: i18next, idiomes `ca` (fallback), `es`, `en`, `fr`, `eu`.
- Tests: Jest 30 (`@react-native/jest-preset`), React Native Testing Library 14 sobre `test-renderer` (APIs asíncrones: sempre `await render/fireEvent`), MSW 3 i emulador d'Auth (firebase-tools 15).

## Comandes
```bash
pnpm install
pnpm start                 # expo start (Google Sign-In requereix build nativa / dev client)
EXPO_PUBLIC_USE_MOCKS=1 pnpm expo start --web   # sense backend ni Firebase, amb dades de prova
pnpm run android           # expo run:android
pnpm run test:unit         # jest unit_tests
pnpm run test:integration  # jest + MSW
pnpm run test:coverage     # unit + integració amb coverage
pnpm run test:e2e          # emulador Firebase Auth (firebase-tools)
```
Config local: `.env` amb els noms de `.env.example` (no llegir ni imprimir valors).

## Capes
```
Screen → hook façana de l'àrea → hook use*Query (React Query) → repositori (contracte)
                                                                 ├ http/ → *Service (static, DTO) → apiClient (Bearer + reintent 401) → fetchWithLog → Backend
                                                                 └ mock/ → dades de prova (EXPO_PUBLIC_USE_MOCKS=1)
```
- `src/shell/` arrencada i navegació · `src/design-system/` tokens i components comuns · `src/features/<àrea>/` pantalles, components i façanes (entry, map, refuge, saved, renovations, profile, proposals, moderation, shared) · `src/repositories/` · `src/hooks/` · `src/services/{dto,mappers}` · `src/models/index.ts` · `src/contexts/AuthContext.tsx` · `src/i18n/`.
- Una sola pila a `src/shell/navigation/RootNavigator.tsx`; pestanyes Mapa, Desats, Reformes i Perfil. Sense finestres emergents.
- `src/screens/` i `src/components/` ja **no existeixen**: els documents que els citen parlen de la interfície anterior, que és a l'historial de git.

## Convencions
- **Comentaris: per defecte, cap** (criteri de [`no-comments`](https://github.com/cursor/plugins/blob/main/pstack/skills/no-comments/SKILL.md), de Lauren Tan). El nom, el tipus o un test expliquen el codi. Només es queden els que diuen el que el codi no pot dir: un comportament imposat per una dependència, plataforma o protocol, el contracte d'una API, una llicència o un enllaç que explica una restricció. Una restricció pròpia va a un tipus, a un test o a `docs/GOTCHAS.md`. Els que queden, en català.
- Català als missatges d'error de serveis; identificadors en anglès; textos d'UI amb `t()` i clau a **les 5 locales**.
- Estils només amb tokens de `src/design-system`, dins de `themed(...)` perquè hi hagi mode clar i fosc (`docs/DESIGN_SYSTEM.md`); un test falla si una pantalla escriu un color.
- Les pantalles no criden serveis: passen per un hook i un repositori. Un repositori torna models i **llança** en error.
- Tot el que espera el servidor es confirma amb `SubmitButton`; missatges amb `useSnackbar`, errors de formulari al camp.
- Serveis: `export class XService { static async ... }`; DTO `XDTO`; mapper `mapXFromDTO`; models amb camps snake_case del backend (el refugi és `Location`).
- Crides al backend sempre amb `apiGet/apiPost/apiPatch/apiDelete` (`src/services/apiClient.ts`), mai amb `fetch`: hi van sols el token, el reintent en 401 i, a cada `POST`, la `Idempotency-Key` que evita duplicats si la connexió cau. No la posis ni la generis a mà. Un `POST` nou que creï files també l'ha de llegir al backend (`@idempotent`): sense això, la clau s'envia però no protegeix.
- Claus de query: registre `queryKeys` a `src/config/queryClient.ts` (no sempre respectat).
- Defaults React Query: staleTime 9 min, gcTime 15 min, retry 2 (queries), 0 (mutacions).

## Top gotchas (llista completa: docs/GOTCHAS.md)
1. Els serveis han de **llançar** en error; `UsersService` retorna `null` i el repositori HTTP ho converteix en error (`orFail`).
2. Mutacions sempre via hook amb invalidacions; fotos/vídeos/avatar només amb `useMediaUpload` (URL PUT prefirmada, el PUT a R2 sense Bearer) i renderitzats amb expo-image i `mediaSource` (`cacheKey` = clau).
3. `mutate()` amb el tipus exacte de `mutationFn`.
4. `AuthContext` buida la cache de React Query quan canvia el compte; el que es desi a fora (AsyncStorage, mòduls) porta l'`uid` i es neteja a `src/shell/sessionCleanup.ts`. La sessió Firebase **sí persisteix** (expo-secure-store → Keystore/Keychain).
5. Un id dins d'una adreça passa sempre per `pathId` (`src/services/apiPath.ts`). La UI no és seguretat: comprovacions d'autor/admin són visuals; autoritza el backend.
6. Cap hook condicional, dins `try/catch` o dins render-props de `Tab.Screen`.
7. No decideixis èxit/error pel text del missatge: usa el codi (`ApiError.code`).
8. `animationName` va fora de `StyleSheet.create`.
9. El mapa descarregat s'usa sense connexió, però no s'ha provat en un telèfon; les tiles són l'única petició del mapa a tercers (`docs/integrations/maps-leaflet-tiles.md`).
10. React Navigation 7: `navigate` a una ruta existent ja no fa tornar enrere; usa `popTo(...)` o `navigate(..., { pop: true })`.
11. CI fa `test:coverage -- -u`: els snapshots no fallen mai a CI.

## Seguretat
- **No llegeixis ni imprimeixis** `.env`, `google-services.json`, `GoogleService-Info.plist` ni secrets d'EAS; només noms de variables.
- L'URL del backend és només a `src/config/api.ts` (`API_BASE_URL`); no hi ha config per entorn.

## Índex de docs
- `docs/DESIGN_SYSTEM.md` — tokens, components, confirmar, moviment, mides.
- `docs/ARCHITECTURE.md` — stack, estructura, capes, navegació, estat, convencions, excepcions, tests.
- `docs/GOTCHAS.md` — què NO fer · `docs/TECH_DEBT.md` — bugs i deute per severitat.
- `docs/flows/` — 01 registre · 02 login/sessió · 03 perfil/compte · 04 preferits/visitats · 05 ocupació · 06 renovations · 07 mapa · 08 detall refugi · 09 fotos · 10 propostes · 11 experiències · 12 dubtes · 13 notificacions push.
- `docs/integrations/` — backend-api · firebase-auth-google · firebase-app-check · firebase-cloud-messaging · maps-leaflet-tiles · external-apis-device · eas-ci-tooling.
- `docs/recipes/` — add-endpoint-call · add-service · add-model · add-screen.
- `docs/legal/` — política de privacitat i termes (esborrany) · compliment-rgpd (registre d'activitats, terminis, pendents).
- `docs/guides/` — getting-started · firebase-setup · google-signin-setup (passos d'execució/configuració).
- `docs/architecture/` — design-patterns · i18n (detall d'ARCHITECTURE).
- `docs/reference/` — experience-service (API i hooks en detall).

## En canviar codi
- Endpoint nou → `docs/recipes/add-endpoint-call.md`; pantalla nova → `docs/recipes/add-screen.md`.
- Corregeixes un bug de `docs/TECH_DEBT.md` → treu-lo o marca'l com a resolt.
- **Mantén `docs/` al dia en el mateix canvi** (no en un de posterior):
  - Canvia el comportament d'un flux → actualitza el `docs/flows/NN-*.md` corresponent.
  - Canvia una integració (backend, Firebase, mapa, APIs externes, EAS/CI) → `docs/integrations/*.md`.
  - Canvia l'stack, les capes, la navegació o una convenció → `docs/ARCHITECTURE.md` (i `docs/architecture/*` si escau) i aquest `CLAUDE.md`.
  - Gotcha nou o resolt → `docs/GOTCHAS.md` i, si és dels principals, la llista "Top gotchas" d'aquí.
  - Detectes deute o un bug que no corregeixes → afegeix-lo a `docs/TECH_DEBT.md` amb la seva severitat.
  - Canvien passos de configuració/execució → `docs/guides/*`; canvia l'API d'un servei documentat → `docs/reference/*`.
  - Crees o elimines un document → actualitza `docs/README.md` i l'"Índex de docs" d'aquí.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
