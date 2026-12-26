# Integració — Mapa: Leaflet en WebView, servidors de tiles i cache offline

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

## Arquitectura
- `src/features/map/mapDocument.ts` genera la pàgina de Leaflet; `components/MapFrame.tsx` la carrega en `react-native-webview` i `MapFrame.web.tsx` en un `iframe` **[FET]**. `components/RefugeMap.tsx` és el component que fan servir les pantalles.
- Llibreries **empaquetades dins l'app** (RGPD): Leaflet 1.9.4, leaflet.heat 0.2.0 i leaflet.markercluster 1.5.3 a `src/vendor/leaflet/leafletAssets.ts`; **cap petició a unpkg.com ni a cap CDN** **[FET]**.
- Tiles: OpenStreetMap (per defecte) o OpenTopoMap (capa de relleu i pas «On és» de «Refugi nou»). L'atribució es veu sempre sobre el mapa, en una sola línia **[FET]**.

## Comunicació app ↔ mapa
Missatges tipats en els dos sentits: `MapCommand` (`points`, `select`, `layer`, `user`, `view`, `theme`, `tile`) i `MapEvent` (`ready`, `select`, `move`, `user-seen`...), a `mapDocument.ts`. Només s'envia el que el mapa pinta de cada refugi (id, coordenades, tipus i nom).

## Una sola càrrega i mode fosc
- La pestanya del mapa no se separa mai de la finestra (`src/shell/navigation/createKeptTabs.tsx`, opció `stays`): les altres s'hi posen al damunt. Amb el navegador de pestanyes de React Navigation, Android desenganxa la pestanya que no es veu, i el mapa es tornava a pintar en tornar-hi **[INFERÈNCIA]**.
- La pàgina ignora una mida de zero: si no, Leaflet llençaria les imatges i les tornaria a demanar.
- De nit, les imatges d'OSM es giren de color amb un filtre CSS i les d'OpenTopoMap només s'enfosqueixen. No es demana cap imatge diferent.

## Cache offline (`src/services/MapCacheService.ts`)
- El Pirineu es divideix en 22 zones (`src/config/mapZones.ts`). Cada una pesa uns 20-60 MB **[INFERÈNCIA]** (unes 45 KB per tile); el mapa sencer n'ocuparia uns 2 GB. Les tiles van a `documentDirectory/map_cache/{z}_{x}_{y}.png`, i les compartides entre dues zones només es baixen una vegada.
- `downloadZone` baixa per lots amb una pausa entremig, es pot parar i continua per on anava. Una zona és completa quan té totes les tiles i la llista de refugis. `adoptWholeMap` reconeix el mapa sencer de les versions anteriors.
- `MapCacheService` només baixa el mapa. La informació i les fotos dels refugis de la zona les hi afegeix `withDownloads` (`src/repositories/downloads.ts`).
- Sense connexió, i si hi ha zona descarregada, la capa `offline` demana cada tile a l'app (`MapEvent` → `MapCommand 'tile'`), que la llegeix del telèfon (`src/features/map/offlineMap.ts`) **[FET]**; **[NO VERIFICAT]** en un telèfon real.

## Gotchas
- Descàrregues massives contra OpenTopoMap/OSM poden violar les seves polítiques d'ús **[INFERÈNCIA]**; no hi ha `User-Agent` propi **[NO VERIFICAT]**.

## Privacitat (RGPD): proveïdors de tiles — decisió provisional
Els tiles són l'**única comunicació del mapa amb tercers** que queda a l'app (Leaflet ja és local; l'altitud passa pel backend). Es mantenen **provisionalment** fins que el PO decideixi si es manté el proveïdor extern o es contracta un servei propi.

| Proveïdor | Host | Quan | Dades que rep |
|---|---|---|---|
| OpenTopoMap (relleu) | `a.tile.opentopomap.org` | en triar la capa de relleu, en situar un refugi nou i en descarregar àrees (`MapCacheService`, `TILE_SERVER`) | IP de l'usuari, `User-Agent`/capçaleres del WebView, coordenades de tile `z/x/y` (revelen la **zona aproximada que mira**) |
| OpenStreetMap (capa per defecte) | `{s}.tile.openstreetmap.org` | en veure el mapa | el mateix |

- **No s'hi envia** cap identificador de l'usuari (UID, token, correu) ni cap dada del compte; són peticions anònimes de tiles **[FET]**.
- La IP + la zona consultada es poden considerar dades personals (RGPD); l'app no pot evitar que el proveïdor les vegi mentre carregui els tiles directament **[INFERÈNCIA]**.
- **Garanties**: no hi ha contracte ni encàrrec de tractament (DPA) amb cap dels dos; s'aplica només la política d'ús/privacitat pública de cada servei (OSMF per a OSM; voluntaris per a OpenTopoMap) **[NO VERIFICAT]**: cal revisar les seves polítiques abans de produir i declarar-ho a la política de privacitat de l'app.
- **Alternatives a decidir**: (a) mantenir-los i declarar-ho a la política de privacitat; (b) contractar un servei de tiles amb DPA; (c) servir tiles propis. No es passen pel backend: les polítiques d'ús dels tiles restringeixen el proxy/descàrrega massiva i multiplicaria el consum del servidor.
