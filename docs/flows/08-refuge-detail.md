# Flux 8 — Detall d'un refugi

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/refuge`): `RefugeScreen` amb quatre seccions (Informació, Experiències, Dubtes, Fotos) i `EmergencyScreen`.
- **Emergència** (`Emergency`, `refugeId` opcional): des de la fitxa comença amb les coordenades del refugi; des del botó 112 del mapa (`EmergencyButton`) busca les de la persona en obrir-se. La posició ve de `locationRepository.getExact()`: GPS precís, 15 s d'espera i, si no respon, l'última coneguda; si no n'hi ha cap, fins a 40 s. La pantalla en diu el marge d'error o, si té 2 minuts o més, quant fa. El botó de trucar hi és sempre, també mentre es busca **[FET]**. No s'ha provat amb el GPS d'un telèfon **[NO VERIFICAT]**.
- **Hooks**: `useRefugeSheet`.
- És una sola ruta (`Refuge`, amb `id` i `section`). Sense valoracions l'estat és «Sense valorar»: ja no es calcula a partir dels equipaments.
- **Informació** (`InfoLayer`) no es desmunta en canviar de secció: les altres s'hi posen al damunt amb una fosa, i en tornar-hi és al mateix punt.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
- **Enrere** des d'Experiències, Dubtes o Fotos torna a Informació; des d'Informació, al mapa.
- **Ja hi he estat** obre `VisitReportScreen`, en cinc passos: dia, dades (nom, municipi, regió, altitud i places), tipus i descripció, què hi ha i ressenya. Només cal el dia, i es pot desar des del primer pas. Els enllaços no s'hi editen. En desar, van per separat: la ressenya i, si s'ha canviat res, una proposta d'edició.
- Rutes i previsió del temps són a la vista; el desplegable «Baixar el refugi» té la còpia per veure'l sense connexió, el PDF, el GPX i el KML.
- **Comptador de fotos** (`RefugeHero`): mentre arriba la llista diu «Carregant fotos», i porta un loader fins que la foto de dalt es veu sencera.
- **Full en PDF** (`features/refuge/pdf`): `useRefugePdf` reuneix refugi, experiències, dubtes i les 9 fotos més noves; `refugeSheetHtml` en fa un HTML (pur, sempre en mode clar) i `expo-print` l'imprimeix en A4. Les imatges i les lletres van a dins del mateix HTML. Si no es poden llegir les experiències, els dubtes o la llista de fotos, no se'n fa cap; una foto que falla s'omet, i el mapa només hi surt si en té totes les peces. No porta el perill d'allaus, que canvia cada dia. **[NO VERIFICAT]** en un telèfon: només s'ha imprès amb Chrome.
- **Avisos** (`NoticesSection`): el perill d'allaus (`useAvalancheNotice`) i, a sota, les reformes d'aquest refugi que comencen d'aquí a 14 dies o menys o que s'estan fent (`useRenovationNotices`), en un sol requadre ambre, sense títol a la vista (el lector de pantalla sí que diu «Avisos»). La informació es llegeix allà mateix; baixar el butlletí o obrir la reforma és una acció petita al final de cada avís. Sense cap avís, l'apartat no hi és. Les reformes surten de la llista de vigents (`useRenovations`), sense cap petició pròpia; si la llista no arriba, no hi ha avís **[FET]**.
- Si no se sap què hi ha a dins, un botó (`propose-inside`) obre la correcció pels equipaments.

## Entrades
- Overlay des del bottom sheet: `src/components/AppNavigator.tsx:275-300`.
- Ruta de pila `RefugeDetail` (param `refugeId`): `AppNavigator.tsx:224-259`.
La mateixa pantalla viu **en dos llocs** (overlay per estat local i ruta de pila); Edit, Doubts i Experiences també existeixen com a overlay i com a ruta **[FET]**.

## Dades (`src/screens/RefugeDetailScreen.tsx`)
| Dada | Hook / servei | Línia |
|---|---|---|
| Refugi | `useRefuge(id)` → `GET /api/refuges/{id}/` | 132 |
| Preferit | `useFavourite(id)` | 133 |
| Experiències (preview 3) | `useExperiences(id)` → `GET /api/experiences/?refuge_id=` | 136-144 |
| Ocupació | `RefugeOccupationModal` (flux [05](05-refuge-visits-occupation.md)) | 844-850, 1176-1182 |

Seccions en ordre: carrusel (3 fotos + pàgina de botons, 725-809) · títol i badges (813-828) · estadístiques (831-853) · descripció amb "llegir més" (857-884) · serveis `info_comp` (887-903) · coordenades + GPX/KML (906-934) · Windy/Wikiloc (938-965) · enllaços (968-984) · dubtes (987-996) · experiències (999-1042) · avís legal (1044-1046).

## Diagrama

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant D as RefugeDetailScreen
    participant QA as QuickActionsMenu
    participant H as hooks (useRefuge, useExperiences, useFavourite)
    participant BE as Backend
    participant AN as AppNavigator

    D->>H: useRefuge(id), useExperiences(id)
    H->>BE: GET /api/refuges/{id}/ i GET /api/experiences/?refuge_id=
    U->>D: obre menú (botó o lliscar des de la vora)
    D->>QA: preferit, visitat, veure al mapa, experiència, dubte, afegir foto, editar, eliminar
    alt editar
        QA->>AN: setRefugeToEdit → EditRefugeScreen (flux 10)
    else eliminar
        QA->>AN: DeleteRefugePopUp → proposta delete (flux 10)
    else afegir foto
        QA->>BE: POST /api/refuges/{id}/media/ (flux 9)
    end
    U->>D: GPX/KML
    D->>D: genera XML → SAF (Android) / expo-sharing (iOS)
    U->>D: Windy / Wikiloc
    D->>D: modal de confirmació → Linking.openURL
```

## Gotchas i bugs
- `RefugisService.getRefugiById` retorna `null` en error (no llança) → React Query no reintenta i la pantalla mostra només `t('common.error')` (`RefugisService.ts:18-29`, `RefugeDetailScreen.tsx:218-237`) **[FET]**.
- **`condition = 0` es perd**: `refugiDTO.condition || determineCondition(...)` (`src/services/mappers/RefugiMapper.ts:111`) substitueix "pobre" (0) per una heurística **[FET]**. Cal `??`.
- `CustomAlert` és dins `{!galleryScreenVisible && ...}` → les alertes de pujada llançades des de la galeria no es veuen (`RefugeDetailScreen.tsx:704-1195`) **[FET segons informe, rang verificat]**.
- La prop `onNavigate` no s'usa; `AppNavigator.handleNavigate` només mostra una alerta (`AppNavigator.tsx:118-120`) **[FET]**.
- "Compartir experiència" no comparteix: obre Experiences; `Share` importat sense ús (`QuickActionsMenu.tsx:11`) **[FET]**.
- Strings fixes ("Motiu: El sistema no pot obrir...", `RefugeDetailScreen.tsx:503`; 'N/A' a 835,841) (la imatge de reserva ja és local i depèn del tipus: `DefaultRefugeImageService`) **[FET]**.
- Helper de detecció de vídeo i mapa d'icones de serveis copiats en diversos fitxers (`RefugeDetailScreen.tsx:70,250-263`, `GalleryScreen.tsx:35`, `PhotoViewerModal.tsx:44`, `RefugeBottomSheet.tsx:13`, `UserExperience.tsx:39`) **[FET]**.
