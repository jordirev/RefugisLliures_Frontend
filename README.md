<p align="center">
  <img src="docs/images/hero.webp" alt="Refugis Lliures: a hut selected on the map, its detail page and a volunteer work day" width="100%">
</p>

<p align="center">
  <a href="https://github.com/jordirev/RefugisLliures_Frontend/actions/workflows/main.yml"><img src="https://github.com/jordirev/RefugisLliures_Frontend/actions/workflows/main.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="https://codecov.io/github/jordirev/RefugisLliures_Frontend"><img src="https://codecov.io/github/jordirev/RefugisLliures_Frontend/graph/badge.svg?token=ZVX2DHC0BL" alt="Test coverage"></a>
  <img src="https://img.shields.io/badge/Expo-SDK%2058-1C3D32?logo=expo&logoColor=white" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/React%20Native-0.88-197053?logo=react&logoColor=white" alt="React Native 0.88">
  <img src="https://img.shields.io/badge/TypeScript-6-197053?logo=typescript&logoColor=white" alt="TypeScript 6">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-CC%20BY--NC--SA%204.0-4B5C56" alt="License: CC BY-NC-SA 4.0"></a>
</p>

<p align="center">
  <a href="#try-it-in-two-minutes">Try it</a> ·
  <a href="#what-you-can-do-with-it">Features</a> ·
  <a href="#from-design-to-app">Design</a> ·
  <a href="#how-it-is-built">Architecture</a> ·
  <a href="#run-the-full-app">Full setup</a> ·
  <a href="https://github.com/jordirev/RefugisLliures_Backend">Backend</a>
</p>

The Pyrenees are full of small huts with no warden and no booking: you walk in, sleep, and leave them as you found them. What is hard is knowing which ones are in good shape, whether there is water nearby, and how many people plan to be there on Saturday.

**Refugis Lliures** is a mobile app that answers those questions with a catalogue of almost 1,500 huts and the reports of the people who visit them. It began as a bachelor's thesis and is now a long-term project on its way to production.

## What you can do with it

<table>
  <tr>
    <td width="25%"><img src="docs/images/map.webp" alt="Map with a hut selected and its summary card"></td>
    <td width="25%"><img src="docs/images/hut.webp" alt="Hut page with altitude, places and condition"></td>
    <td width="25%"><img src="docs/images/visits.webp" alt="Calendar with the people expected each night"></td>
    <td width="25%"><img src="docs/images/experiences.webp" alt="Experiences and photos from visitors"></td>
  </tr>
  <tr>
    <td valign="top"><b>Find a hut.</b> Search by name, valley or town, and filter by type, condition, altitude, places and equipment.</td>
    <td valign="top"><b>Know what to expect.</b> Altitude, places, condition, water, fireplace and the date of the last visit.</td>
    <td valign="top"><b>See who is going.</b> Say which night you will be there and check how full the hut looks.</td>
    <td valign="top"><b>Share how it was.</b> Rate the condition, write a report and add photos or videos.</td>
  </tr>
  <tr>
    <td><img src="docs/images/renovations.webp" alt="List of upcoming volunteer work days"></td>
    <td><img src="docs/images/proposal.webp" alt="Proposed correction showing the old and new values"></td>
    <td><img src="docs/images/layers.webp" alt="Map layers and offline download"></td>
    <td><img src="docs/images/emergency.webp" alt="Emergency screen with the 112 button and coordinates"></td>
  </tr>
  <tr>
    <td valign="top"><b>Help repair it.</b> Organise or join volunteer work days, with a list of what to bring.</td>
    <td valign="top"><b>Keep the data right.</b> Propose new huts and corrections. An administrator reviews each one.</td>
    <td valign="top"><b>Choose your map.</b> Street or topographic, clusters or heat map, with an offline download.</td>
    <td valign="top"><b>Call for help.</b> One button for 112, with the coordinates to read out. Works offline.</td>
  </tr>
</table>

The app is available in Catalan, Spanish, French, English and Basque. It has a dark mode, and you can download up to 20 huts to read without a connection:

<p align="center">
  <img src="docs/images/dark-mode.webp" alt="Map, hut page and work day in dark mode" width="100%">
</p>

<sub>These are screenshots of the app running on its web build with the sample data included in this repository. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.</sub>

## Try it in two minutes

You do not need an account, a backend or a real API key. Install [Node.js](https://nodejs.org/) 22.13 or later and [pnpm](https://pnpm.io/installation) (`npm install -g pnpm`), then:

```bash
git clone https://github.com/jordirev/RefugisLliures_Frontend.git
cd RefugisLliures_Frontend
pnpm install
cp .env.example .env
```

The last line creates a configuration file with placeholder values, which is enough for this mode. Now start the app with sample data.

macOS and Linux:

```bash
EXPO_PUBLIC_USE_MOCKS=1 pnpm expo start --web
```

Windows (PowerShell):

```powershell
$env:EXPO_PUBLIC_USE_MOCKS=1; pnpm expo start --web
```

Open <http://localhost:8081> and make the window as narrow as a phone. You are signed in as a sample user, and your changes last until you reload.

Add one of these to the address to see other situations:

| Address | What it shows |
|---|---|
| `/?sessio=no` | Signed out: sign-in and registration |
| `/?dades=buit` | A brand-new account with nothing saved |
| `/?dades=lent` | Loading states |
| `/?dades=error` | The server is not responding |

## From design to app

Every screen was designed before it was built. The design defines one green, one typeface, and a colour and illustration for each type of hut. In the code, those decisions are tokens in [`src/design-system`](src/design-system), and a test fails if a screen uses a colour that is not one of them.

<p align="center">
  <img src="docs/images/design-to-app.webp" alt="The map and hut page: design on the left, finished app on the right" width="100%">
</p>
<p align="center">
  <img src="docs/images/design-system.webp" alt="Design foundations: colours, hut types, condition icons, type scale and shapes" width="100%">
</p>

## How it is built

| Area | Technology |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript 6 |
| Navigation and motion | React Navigation 7, Reanimated 4, Gesture Handler |
| Server data | TanStack Query 5 |
| Sign-in | Firebase Authentication with email or Google |
| Map | Leaflet in a WebView, bundled with the app so it loads no code from third parties |
| Translations | i18next |
| Testing | Jest 30, React Native Testing Library, MSW, Firebase Auth emulator |
| Delivery | GitHub Actions, SonarCloud, Codecov, EAS Build |

Screens never call the network. They use a hook, which uses a repository, and each repository has two implementations: the real API and the in-memory sample data. That is why the whole app can run without a server.

```mermaid
flowchart LR
  Screen --> Facade[Feature hook] --> Query[TanStack Query hook] --> Repo{{Repository}}
  Repo -->|real| Service --> Client[API client] --> API[(Backend)]
  Repo -->|sample data| Memory[(In memory)]
```

```text
src/
├── shell/           start-up and navigation
├── design-system/   tokens, icons and shared components
├── features/        entry, map, refuge, saved, renovations, profile, proposals, moderation
├── repositories/    contracts, with http/ and mock/ implementations
├── hooks/           queries and mutations
├── services/        HTTP calls, DTOs and mappers
└── i18n/            translations
```

Photos and videos are compressed on the phone and uploaded straight to storage through a signed URL, so they never pass through the API server.

## Run the full app

This runs the Android app against the real backend, with sign-in. Install Node.js, [Android Studio](https://developer.android.com/studio) with an emulator or a connected phone, and a JDK.

1. **Create a Firebase project** with email sign-in enabled, and register a web app and an Android app with the package `com.refugislliures.app`. Follow the [Firebase guide](docs/guides/firebase-setup.md), and the [Google Sign-In guide](docs/guides/google-signin-setup.md) if you want that too.
2. **Add your configuration.** Replace the placeholder values in `.env` with the ones from Firebase, and save `google-services.json` in the project root.

3. **Choose the backend** in [`src/config/api.ts`](src/config/api.ts). It must use the same Firebase project as the app, so to work with your own project, [run the backend](https://github.com/jordirev/RefugisLliures_Backend#readme) as well.
4. **Build and install the app.**

   ```bash
   pnpm run android
   ```

After the first build, `pnpm start` is enough. Google Sign-In does not work in Expo Go. If something fails, see the [troubleshooting table](docs/guides/getting-started.md#6-solució-de-problemes).

## Tests

| Command | What it runs |
|---|---|
| `pnpm run test:unit` | Unit tests |
| `pnpm run test:integration` | Whole flows, with the API simulated by MSW |
| `pnpm run test:coverage` | Both, with a coverage report |
| `pnpm run test:e2e` | Authentication against the Firebase emulator (needs Java 21) |

All of them run on every pull request to `develop` and `main`.

## Project status

- Android comes first. There is no iOS build yet.
- Avalanche danger, on the map and on each hut, is ready in the app but stays hidden until the server provides the data.
- Offline maps are implemented but have not been tested on a phone in the mountains.
- Known issues are tracked in [`docs/TECH_DEBT.md`](docs/TECH_DEBT.md).

## Documentation

The technical documentation is in Catalan. Start with the [index](docs/README.md), or go to:

- [Architecture](docs/ARCHITECTURE.md) and [design patterns](docs/architecture/design-patterns.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [User flows](docs/README.md#fluxos-dusuari-amb-diagrama-mermaid), each with a sequence diagram
- [Recipes](docs/README.md#receptes) for adding a screen, a model, a service or an endpoint

## License

[Creative Commons BY-NC-SA 4.0](LICENSE). You may share and adapt this project with attribution and under the same license. Commercial use is not allowed.

Created by [Jordi Reverter](https://github.com/jordirev).
