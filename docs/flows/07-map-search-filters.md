# Flux 7 — Mapa, cerca, filtres i mapes offline

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/map`): `ExplorerScreen` (mapa i llista), `SearchScreen`, `FiltersScreen`, `MapLayersScreen`.
- **Hooks**: `useExplorer` (`ExplorerContext`), `useOfflineMap`.
- Mapa i llista comparteixen cerca i filtres. Els filtres són funcions pures (`filters.ts`); si no en surt cap, es proposa quin treure (`suggestRemoval`). Sense connexió es fan servir les zones descarregades: vegeu «Mapa sense connexió».
- **Mapa sense connexió** (`OfflineZonesScreen`, ruta `/mapa-sense-connexio`): el Pirineu es divideix en 22 zones (`config/mapZones.ts`), que surten com a requadres. Es baixa, s'actualitza o s'esborra cada una per separat; qui tenia el mapa sencer d'abans el conserva (`adoptWholeMap`) **[FET]**. Amb el mapa es baixa la fitxa de cada refugi de la zona: vegeu «Baixats» a `04-favourite-visited.md`.
- **Amb un refugi triat** desapareixen els botons del mapa i el crèdit d'OpenStreetMap (`map-tools`); en tancar-lo, la targeta baixa i s'esvaeix en 240 ms i els botons tornen.
- **Barra de lletres** (`LetterScroller`): surt si la llista va per nom o per zones. S'arrossega i la llista va amb el dit; la lletra (la de la zona, si va per zones) surt al costat del dit i el mòbil vibra a cada canvi. `rowHeights.ts` diu quina fila hi ha a cada part de la llista amb les alçades ja vistes i, per a la resta, la mitjana de les del mateix tipus Mentre s'arrossega hi ha l'esquelet a sota, perquè les targetes es pinten més a poc a poc que el dit **[FET]**, també al telèfon.
- **La llista no es desmunta** en obrir un refugi: en tornar és on era **[FET]**.
- **Filtres**: res marcat vol dir «tots». Es poden triar diversos tipus i diversos estats; un refugi sense estat informat no surt si se'n tria algun. «Xemeneia» i «Estufa» (`poele`) són filtres separats. La pantalla es prepara abans que es toqui el botó.
- **Ordre de la llista** (`ExplorerContext`): distància, nom, altitud, estat i places. Els tres últims són una sola línia cadascun al menú i es giren amb el botó de la fletxa (`sort-reverse`); `MEASURES` diu quins es poden girar. Els refugis sense la dada van sempre al final, i els empats, per nom **[FET]**.
- **Afegir un refugi**: el botó «+» és a baix a la dreta, tant al mapa com a la llista **[FET]**.
- **Per zones** (`group-town`): la mateixa llista classificada per municipi (`groupByTown`, `features/map/areas.ts`). L'ordre triat es manté a dins de cada zona; se n'ensenyen 5 (`PER_AREA`) i «Veure'ls tots» obre la resta; les zones van per proximitat si s'ordena per distància i, si no, per ordre alfabètic. Es fa al telèfon, sense cap petició. No es recorda en tancar l'app **[FET]**.
- **La meva ubicació**: el primer toc centra i ensenya el punt; si ja es veu, un altre toc l'apaga; si el mapa s'ha mogut lluny, hi torna. Apagada, es recorda (`showMe`) i no torna sola en obrir l'app. Si el mòbil encara no té cap posició, el botó espera fins a 40 segons després de respondre els diàlegs d'Android abans de dir que no la troba (`deviceLocation.ts`) **[FET]**; no s'ha provat en un telèfon **[NO VERIFICAT]**.
- **Boles dels grups**: creixen amb el nombre de refugis, de 44 a 86 px. Al **mapa de calor** els refugis surten al zoom 11, i al normal els grups es desfan al 12.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
- **Enrere** d'Android treu primer el refugi triat; sense cap triat, surt de l'app.
- Si s'apaga la ubicació del telèfon, el punt desapareix; torna en encendre-la.

## Peces
| Capa | Fitxer |
|---|---|
| Tab | `src/components/TabsNavigator.tsx:53-96` (Map) |
| Pantalla | `src/screens/MapScreen.tsx` |
| Mapa | `src/components/MapViewComponent.tsx` → `src/components/LeafletWebMap.tsx` (WebView + Leaflet) |
| Filtres / cerca / capes | `src/components/FilterPanel.tsx`, `src/components/SearchBar.tsx`, `src/components/LayerSelector.tsx` |
| Fitxa ràpida | `src/components/RefugeBottomSheet.tsx` |
| Hook | `src/hooks/useRefugesQuery.ts:13-24` (`useRefuges`), `useRefuge` |
| Servei | `src/services/RefugisService.ts` (`getAllRefugis`, `getRefugiById`) |
| Offline | `src/components/OfflineMapManager.tsx`, `src/services/MapCacheService.ts` |

## Diagrama — càrrega i selecció

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant MS as MapScreen
    participant H as useRefuges
    participant S as RefugisService
    participant BE as Backend
    participant W as LeafletWebMap (WebView)
    participant BS as RefugeBottomSheet

    MS->>H: useRefuges(filterParams | undefined)
    H->>S: getAllRefugis()
    S->>BE: GET /api/refuges/?altitude_min&...&type=a,b&condition=0,1
    BE-->>S: {count, results}
    S-->>H: DTOs → mapRefugisFromDTO
    MS->>MS: filtre local per nom (≥2 caràcters) + suggeriments
    MS->>W: injectJavaScript(updateMarkers JSON)
    W->>W: cluster / heatmap (Leaflet + plugins empaquetats a `src/vendor/leaflet`)
    U->>W: toca marcador
    W-->>MS: postMessage {type:'locationSelect', id}
    MS->>BS: AppNavigator mostra bottom sheet
    BS->>H: useRefuge(id) → GET /api/refuges/{id}/
    U->>BS: Veure detalls → RefugeDetailScreen (overlay)
```

## Diagrama — descàrrega offline

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant OM as OfflineMapManager
    participant MC as MapCacheService
    participant BE as Backend
    participant T as Servidor de tiles
    participant FS as FileSystem / AsyncStorage

    U->>OM: Descarregar mapes
    OM->>MC: downloadTilesForArea(PYRENEES_BOUNDS, 6, 14)
    MC->>BE: fetch GET /api/refuges/ (sense apiClient)
    MC->>FS: AsyncStorage map_cache_refuges
    loop lots de 5 tiles, 100 ms
        MC->>T: GET tile
        MC->>FS: documentDirectory/map_cache/z_x_y.png
    end
    MC->>FS: AsyncStorage map_cache_metadata
    Note over MC: getTileUrl / hasTile mai s'usen: el mapa sempre demana tiles online
```

## Passos
- Filtres al servidor: `Filters {types, altitude[0..3250], places[0..30], condition[]}` (`MapScreen.tsx:21-22,40-45`) → `filterParams` (48-74) amb `type` i `condition` separats per comes.
- Cerca: **client-side** sobre la llista carregada (`searchRefuges`, `src/features/map/search.ts`), pel nom, pel municipi i per l'altre nom del refugi (`surname`). El servidor no envia mai `surname` **[FET]**: és a `src/features/map/aliases.json`, per coordenades (4 decimals), tret de `final_data_refuges.json` del backend. Si allà canvien, cal tornar-lo a generar. El paràmetre `search → name` del servei no s'usa: gastaria el límit de la llista sencera.
- Sense filtres el backend retorna la llista de coordenades (id, name, coord, geohash); el mapper la tracta com un `RefugiDTO` complet i perd `geohash` (`src/services/mappers/RefugiMapper.ts:91-127`) **[FET]**.
- Capes: OpenTopoMap per defecte o OpenStreetMap (`LeafletWebMap.tsx:221-228`); representació `cluster` (`maxClusterRadius` 80, sense clúster a zoom ≥12), o heatmap (ja no hi ha representació de punts individuals).
- "Localitza'm": `expo-location` → `setUserLocation` → injecció a la WebView amb zoom 8 (`MapViewComponent.tsx:67-112`).
- Mode offline: `MapScreen.tsx:80-113` llegeix `MapCacheService.getOfflineRefuges()`.
- Gestor offline a la UI: botó de descàrrega dels controls del mapa (`MapViewComponent.tsx:57-64`, `testID="download-button"`) → modal `OfflineMapManager` amb barra de progrés, estat i mida de la cache, i botons per descarregar o esborrar. Zona `PYRENEES_BOUNDS` = lat 41.5–43.5, long −2.5–3.5, zoom 6–14 (`MapCacheService.ts:46-51`, `OfflineMapManager.tsx:63-66`); tiles PNG d'OpenTopoMap a `documentDirectory`. L'antiga documentació (zoom 8–14, 50–150 MB, "funciona offline") no quadra amb el codi.

## Gotchas i bugs
- **Els mapes offline no funcionen**: les tiles es descarreguen però cap codi les llegeix (`MapCacheService.ts:212-234` sense ús) i només les tiles venen de la xarxa (Leaflet ja és local) **[FET]** → offline només funciona la llista de refugis **[INFERÈNCIA]**.
- Descàrrega de ~45.640 tiles **[INFERÈNCIA, càlcul]**; una sola fallada marca la cache com a incompleta (`MapCacheService.ts:195`); la política d'ús de tiles d'OpenTopoMap/OSM desaconsella descàrregues massives **[INFERÈNCIA]**.
- Marcadors obsolets quan un filtre retorna 0 resultats: només s'injecta si `locations.length > 0` (`LeafletWebMap.tsx:54`) **[FET]**.
- Hooks dins el render-prop del `Tab.Screen` i `onLocationSelect(null)` en perdre el focus, que deixa `showBottomSheet=true` amb ubicació nul·la (`TabsNavigator.tsx:70-84`, `AppNavigator.tsx:123-126`) **[FET]**.
- El HTML de la WebView es regenera quan arriba l'estat de la cache (`LeafletWebMap.tsx:546`) → recàrrega del mapa **[INFERÈNCIA]**.
- Strings en català fixos a `OfflineMapManager.tsx` i `MapViewComponent.tsx` **[FET]**.
- Els màxims de filtre (30 places, 3250 m) s'envien com a límit superior quan es toca el filtre i exclouen refugis per sobre **[INFERÈNCIA]**.

## Perill d'allaus
- **Dades**: `useAvalanches` (`features/shared/avalanches.ts`) → `useAvalancheZones` → `avalancheRepository.listZones` → `AvalancheService` → `GET /api/avalanches/`. **[NO VERIFICAT]** El backend encara no té l'endpoint: mentre respongui 404, la llista és buida i la funció no es veu enlloc.
- **Quan surt**: només si hi ha alguna zona amb `valid_to` futur. A l'estiu, ni l'interruptor ni la fila de la fitxa.
- **Mapa**: interruptor a `MapLayersScreen` (`showAvalanches`, desat amb les preferències, apagat per defecte). Les zones van en un `pane` propi sota els refugis i no reben tocs. Una zona sense nivell es pinta amb la vora discontínua, sense color.
- **Fitxa**: `useAvalancheNotice`, dins de l'apartat «Avisos» ([flux 8](08-refuge-detail.md)), busca la zona amb `zoneAt` (punt dins de polígon) i obre el PDF oficial, o el web del servei si no hi ha PDF. Si la petició falla, o si cap zona cobreix el refugi, ho diu: callar semblaria «no hi ha perill».
- El nivell és de tota la zona, no d'un vessant. Els textos ho han de dir sempre.
