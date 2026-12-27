# Integració — Expo/EAS Build, GitHub Actions, SonarCloud, Codecov, emulador Firebase

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

## Expo
- Expo SDK ~58 (`expo` ~58.1.5), React Native 0.88.2, React 19.3.0, Jest ~30.5, TypeScript ~6.0; **Strict TypeScript API** de RN per defecte (els imports profunds `react-native/Libraries/*` ja no són API suportada; refs amb `ScrollViewInstance`/`TextInputInstance`/`ViewInstance`); **R8 activat per defecte als builds release** (verificació del build release **pendent** **[NO VERIFICAT]**); nova arquitectura i edge-to-edge obligatòries (ja no hi ha `newArchEnabled`/`edgeToEdgeEnabled` a `app.config.js`; RN 0.86 inclou correccions d'edge-to-edge). Hermes v1 és el motor per defecte; la regressió de memòria de Hermes V1 de SDK 56 està **resolta** des d'`expo` ≥ 57.0.9 i la regressió d'arrencada en dev des d'`expo` ≥ 57.0.17 (no baixis d'aquestes versions). `expo/fetch` és el `fetch` global (no cal canviar `fetchWithLog` ni `MediaUploadService`). `expo-status-bar` és a `plugins`.
- `app.config.js`: nom "Refugis Lliures", `android.package` `com.refugislliures.app`, `ios.bundleIdentifier` `cat.refugislliures.app` (comentari: "Cambiar valor"), permisos d'ubicació i emmagatzematge, plugins `expo-location`, `@react-native-google-signin/google-signin`, `expo-video` (L28-98).
- La carpeta `android/` existeix en local però **no** està versionada (`git ls-files android` buit); no hi ha `ios/` **[FET]**.
- Des d'SDK 57 `pnpm expo prebuild` **neteja i regenera** `android/` per defecte (`--no-clean` per desactivar-ho). No afecta el repo (CNG: `android/` és al `.gitignore`), però qualsevol canvi manual local a `android/` es perd **[FET]**.
- Comandes: `pnpm start` (expo start), `pnpm run android` (`expo run:android`).
- Google Sign-In necessita **build nativa** (dev client), no Expo Go **[FET pel codi de fallback]**.
- Passos per posar en marxa l'entorn: [guides/getting-started.md](../guides/getting-started.md).

## EAS (`eas.json`, `.eas/workflows/create-production-builds.yml`)
- Perfils: `development` (dev client, APK intern), `preview` (APK intern), `production` (app-bundle, store).
- `preview` no fa servir la memòria cau de Maven d'EAS (`EAS_BUILD_DISABLE_MAVEN_CACHE`, i `GRADLE_USER_HOME` propi perquè no s'hi llegeixi el seu `init.gradle`): el 27/12/2026 dues builds seguides van fallar amb `Read timed out` ([expo/eas-cli#3307](https://github.com/expo/eas-cli/issues/3307)). **[FET]** Sense ella, la build següent va acabar bé (26 min). `production` no ho porta; si hi passa el mateix, cal copiar-ho.
- Workflow EAS: build Android de producció, **només manual** (`eas workflow:run .eas/workflows/create-production-builds.yml`). Fusionar a `main` no llança cap build **[FET]**.
- Els tres perfils fixen la mateixa versió de pnpm que `packageManager` (`package.json`): puja-les juntes **[FET]**.
- `GOOGLE_SERVICES_JSON_BASE64` (variable d'EAS, de tipus fitxer o text en Base64) genera `google-services.json` a `app.config.js:9-26`. Les variables `FIREBASE_*` a EAS: **[NO VERIFICAT]**.

## pnpm (`pnpm-workspace.yaml`)
- `nodeLinker: hoisted`: `node_modules` pla, com el de npm. `transformIgnorePatterns` de Jest i les builds natives a Windows en depenen **[FET]**.
- `allowBuilds`: cap dependència no executa scripts en instal·lar-se. Si una de nova en porta, `pnpm install` falla fins que s'hi afegeix amb `true` o `false` **[FET]**.
- El lock és `pnpm-lock.yaml`; no hi ha d'haver `package-lock.json`.

## GitHub Actions (`.github/workflows/main.yml`)
Push/PR a `main`, `develop`; Node 22: `pnpm install --frozen-lockfile` → `pnpm run test:coverage -u` → `pnpm run test:e2e` (emulador d'Auth) → Codecov (`coverage/lcov.info`) → SonarQube (`sonarcloud.io`).
- El token del flux només pot llegir el codi (`permissions: contents: read`) i les accions estan fixades per SHA: en actualitzar-ne una, canvia el SHA i el comentari de versió **[FET]**.
- **`-u` actualitza els snapshots a CI** → els tests de snapshot **mai fallen** a CI **[FET]** (L33).

## SonarCloud (`sonar-project.properties`)
`projectKey=jordirev_RefugisLliures_Frontend`, `sources=src`, `tests=src/__tests__`; exclou del coverage dto, models, índexs, `mockData.ts`, `firebase.ts`, locales, `App.js`, `index.js`.

## Tests (Jest)
- `metro.config.js`: `babelTransformerPath` = `react-native-svg-transformer/expo` (l'entrada genèrica trencava el bundling de Metro a SDK 55) **[FET]**.
- `jest.config.js`: preset `@react-native/jest-preset` (paquet separat des de RN 0.85; fixat a `0.88.2`, la mateixa versió que `react-native`, sinó `pnpm install` avisa que les versions no encaixen), `testEnvironment: 'node'`, mapeja `@env` → `__mocks__/env.js`, `expo-constants` → mock; `forceExit: true`.
- `jest.setup.js`: mocks d'AsyncStorage, BackHandler (`jest.spyOn` sobre `react-native`), native-stack, etc. `jest.config.e2e.js` també usa `@react-native/jest-preset` (el preset `react-native` ja no existeix). Jest 30 reescriu la capçalera dels `.snap` (`// Jest Snapshot v1, https://jestjs.io/docs/snapshot-testing`).
- Integració amb **MSW 3** (requereix Node ≥ 22.12): `src/__tests__/integration/setup/mswServer.ts`, `mswHandlers.ts`, `firebaseMocks.ts`, `testUtils.tsx`. L'API (`http`, `HttpResponse`, `msw/node`) no ha canviat respecte de v2, però `msw` 3 i les seves dependències (`@msw/url`, `@mswjs/interceptors` 0.45, `rettime`, `@open-draft/*`, `headers-polyfill`, `tough-cookie`, `cookie`) es publiquen només com a ESM: `jest.config.js` les afegeix a `transformIgnorePatterns`, transpila també `.mjs` i usa `jest.transform.js` (babel-jest + substitució d'`import.meta.url`, que `@mswjs/interceptors` usa per carregar el WASM de llhttp i no existeix en CommonJS) **[FET]**.
- **firebase-tools 15** (`test:e2e`): requereix Node ≥ 20 i Java 21 per a l'emulador; `firebase.json` no ha calgut canviar-lo **[FET]**.
- E2E: `jest.config.e2e.js` + `firebase emulators:exec --only auth` (`package.json` script `test:e2e`), `src/__tests__/E2E/auth.e2e.test.ts`.
- Scripts: `pnpm test` (unit+integració amb coverage i després E2E), `pnpm run test:unit`, `test:integration`, `test:coverage`, `test:watch`.
- Estructura duplicada: `src/__tests__/services/` i `src/__tests__/unit_tests/services/` (també `hooks/` i `mappers/`) contenen tests del mateix codi **[FET]**.
