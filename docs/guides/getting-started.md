# Guia — Posada en marxa de l'entorn de desenvolupament

> Consolida i actualitza les antigues `README/README.md`, `README/START_HERE.md` i `README/README_NATIVE.md` (octubre 2026).
> Configuració prèvia necessària: [firebase-setup.md](firebase-setup.md) (obligatori) i [google-signin-setup.md](google-signin-setup.md) (per al login amb Google).

## 1. Prerequisits
- Node.js ≥ 22.13 (exigit per Expo SDK 58; CI usa 22.x, `.github/workflows/main.yml`; localment s'ha provat amb 22.23) i pnpm (`npm install -g pnpm`; `packageManager` a `package.json` en fixa la versió). No hi facis servir `npm install`: crearia un segon fitxer de versions.
- Android Studio amb un emulador o un dispositiu Android amb depuració USB. No hi ha carpeta `ios/` ni configuració d'iOS mantinguda.
- Java JDK (per a `keytool` i la build nativa d'Android).
- Opcional: `firebase-tools` per als tests E2E (emulador d'Auth).

## 2. Instal·lació
```bash
git clone https://github.com/jordirev/RefugisLliures_Frontend.git
cd RefugisLliures_Frontend
pnpm install
cp .env.example .env      # i omple'l: vegeu firebase-setup.md
```

## 3. Executar l'app
| Opció | Comanda | Quan |
|---|---|---|
| Build nativa d'Android (dev client) | `pnpm run android` (`expo run:android`) | **Recomanada.** Necessària per a Google Sign-In. |
| Servidor Metro | `pnpm start` (`expo start`) | Un cop instal·lada la build de desenvolupament; prem `a` per obrir-la a Android. |
| Expo Go | `pnpm start` i escanejar el QR | Només per a proves ràpides: **no** funciona Google Sign-In. |

Perfils d'EAS (`eas.json`): `development` (dev client, APK intern), `preview` (APK intern), `production` (app-bundle). Vegeu [integrations/eas-ci-tooling.md](../integrations/eas-ci-tooling.md).

> L'app sempre parla amb el backend de Render que diu `src/config/api.ts` (ara el provisional, amb la base de dades `dev`; vegeu [integrations/backend-api.md](../integrations/backend-api.md)). La primera petició pot trigar uns segons si el servidor estava aturat.

### Provar-la sense backend ni Firebase
```bash
EXPO_PUBLIC_USE_MOCKS=1 pnpm expo start --web
```
A PowerShell: `$env:EXPO_PUBLIC_USE_MOCKS=1; pnpm expo start --web`. Fa servir les dades de `src/repositories/mock`; els canvis duren fins que es recarrega la pàgina. Des de l'adreça es poden forçar casos: `?sessio=no`, `?sessio=edat`, `?dades=error`, `?dades=buit`, `?dades=lent`; i des de la consola, `__refugisMock.latency`, `.offline` i `.hang`.

### Proves en local amb una development build: token de desenvolupador
> **Fes servir sempre un token de desenvolupador (*debug token*) d'App Check.** Play Integrity no accepta una build feta a l'ordinador, i el servidor publicat exigeix App Check: sense el token pots entrar i consultar, però crear un compte, publicar, pujar fotos, apuntar-te a una visita o moderar dona un 403 `app_check_failed`.

1. Crea'l a la consola de Firebase i posa'l al `.env` com a `FIREBASE_APP_CHECK_DEBUG_TOKEN` ([passos](../integrations/firebase-app-check.md#token-de-proves)).
2. `pnpm run android` i, si Metro ja estava obert, `pnpm expo start -c`.

És secret i de cadascú: mai al repositori, al xat ni a EAS. No cal desactivar App Check al servidor per fer proves. Al web amb dades de prova (`EXPO_PUBLIC_USE_MOCKS=1`) i als tests no en cal cap.

## 4. Scripts útils
```bash
pnpm start                  # expo start
pnpm run android            # expo run:android (build nativa)
pnpm test                   # unit + integració amb coverage, i després E2E
pnpm run test:unit          # jest __tests__/unit_tests
pnpm run test:integration   # jest __tests__/integration (MSW)
pnpm run test:coverage      # unit + integració amb coverage
pnpm run test:watch
pnpm run test:e2e           # emulador Firebase Auth
pnpm run test:e2e:ui        # arrenca l'emulador d'Auth amb UI
```

## 5. Consells de desenvolupament
- Hot reload automàtic en desar; els logs surten a la consola de Metro (totes les peticions HTTP es registren via `fetchWithLog`).
- Menú de desenvolupament al dispositiu: sacseja'l o prem `m` a la consola de Metro.
- Després de canviar `.env` o `babel.config.js`, reinicia Metro **netejant la cache**: `pnpm expo start -c` (equivalent a `pnpm start --clear`).
- Les variables de `.env` que llegeix `app.config.js` (Firebase) només s'apliquen en regenerar la build nativa (`pnpm run android`).

## 6. Solució de problemes
| Símptoma | Solució |
|---|---|
| El dispositiu no connecta amb Metro | Mateixa xarxa Wi-Fi que l'ordinador, sense VPN; reinicia `pnpm start`. Amb USB: `adb reverse tcp:8081 tcp:8081`. |
| Errors estranys de dependències | `rm -rf node_modules && pnpm install --frozen-lockfile`. |
| Canvis de `.env` que no s'apliquen | `pnpm expo start -c`; si afecten Firebase, torna a fer `pnpm run android`. |
| `Missing App configuration value: "projectId"` o `auth/invalid-api-key` | `.env` absent o incomplet: [firebase-setup.md §6](firebase-setup.md#6-solució-de-problemes). |
| El login amb Google diu que no està disponible | Estàs a Expo Go: cal la build nativa ([google-signin-setup.md](google-signin-setup.md)). |
| `Cannot find module '@env'` a l'editor | Ja hi ha `src/types/env.d.ts`; reinicia el servidor de TypeScript de VS Code. |
| Windows: `ninja: error: ... Filename longer than 260 characters` o `ninja: error: mkdir(CMakeFiles/...): No such file or directory` en compilar | Activa els camins llargs de Windows i força CMake 3.31.6 (ninja 1.12) amb l'init script global de Gradle: vegeu [GOTCHAS #40](../GOTCHAS.md). |

## 7. Recursos
[Expo](https://docs.expo.dev/) · [React Native](https://reactnative.dev/) · [React Navigation](https://reactnavigation.org/) · [TanStack Query](https://tanstack.com/query/latest)
