# Flux 9 — Pujar fotos/vídeos a un refugi, galeria, denúncia i esborrat

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/refuge`): `UploadPhotosScreen`, `PhotoViewerScreen` i `PhotosSection`; denunciar, a `features/moderation/screens/ReportScreen`.
- **Hooks**: `useMediaUpload`, `features/shared/useMediaPicker`, `features/shared/useSendMedia`, `features/shared/usePublishMedia`. Quan es publiquen no surt cap avís: la foto ja es veu. Sí que n'hi ha si alguna falla o queda per enviar.
- **Sense connexió**, o si cau a mitges, el que falta es desa al mòbil i es puja després ([bústia de sortida](../ARCHITECTURE.md#sense-connexió)). Surt a la secció Fotos amb les miniatures. La foto de perfil necessita connexió.
- `uploadFiles` torna els fitxers que es poden tornar a enviar a `unsent`; en passar-los-hi una altra vegada, continua on era.
- `useMediaUpload` ara torna `{ pick, upload, progress, isPreparing, isUploading }` i no ensenya cap avís: `pick` diu quins fitxers s'han rebutjat i per què. La declaració de drets és a `RightsNote` (sota les fotos: només la icona, i el text surt en tocar-la) i a les normes de la pantalla de pujar fotos, i `upload` en deixa constància abans d'enviar res.
- **Data de les fotos**: la galeria, el visor i el PDF de la fitxa fan servir `photoDate` (`features/shared/photoGroups.ts`): quan es va fer la foto (`taken_at`) i, si no se sap o és posterior a la pujada, quan va arribar a l'app (`uploaded_at`).
- **Fotos importades**: si `external_source_url` és d'una web de la llista de `features/shared/PhotoTags.tsx`, la foto porta una etiqueta amb el nom de la web, que obre la pàgina del refugi. Al visor substitueix l'autor.
- **Fotos d'una reforma**: són fotos del refugi amb `renovation_id`. A la graella i al visor porten un enllaç a la reforma (`RenovationTag`); obertes des de la reforma, no. Al visor va centrat just a sota de la foto i es mou amb ella en passar pàgina. Hi ha una franja reservada sempre sota la foto (`TAG_SPACE`): l'enllaç hi va si la foto omple l'alçada, si està ampliada o si és un vídeo, i ni la cara ni el nom es mouen mai. `UploadPhotos` amb `renovationId` les hi puja (`target: 'renovation'`) i hi torna en acabar, i la bústia de sortida també el conserva.
- **Denúncies** (`src/features/moderation`): una sola llista de fotos i textos (`useReportQueue`), que es revisen a `ReviewReportScreen` i `ReviewTextScreen` amb el mateix formulari (`DecisionForm`). Les de textos van per `TextModerationService`: `POST /text-reports/`, `GET` i `PATCH /admin/text-reports/`. Els errors es distingeixen pel codi (`own_content`, `already_reported`, `already_resolved`, `media_review_pending`). Totes les denúncies d'un mateix text es resolen de cop: `ReviewTextScreen` n'ensenya totes les versions i tots els motius. Les fotos i els vídeos denunciats es veuen sencers. Retirar un text l'esborra amb tot el que en penja, i la pantalla ho avisa.
- **Els que no s'enviaran**: surten a la graella (`MediaTiles`) després dels bons, atenuats, amb la icona de l'avís, i el motiu a sota, amb el nom del fitxer. No compten per al màxim, l'ordre ni la portada; la creu en treu també el missatge, i tornar a triar els substitueix. `mediaRepository.discard` en fa una miniatura sense metadades i esborra la còpia de l'original; si no se'n pot fer cap, queda el fons llis.
- **Ordre**: es manté premuda una foto i s'arrossega (`MediaTiles`); amb lector de pantalla hi ha «Moure-la abans» i «Moure-la després». El servidor ensenya primer l'última que desa: `uploadFiles` les confirma a l'inrevés perquè la primera triada surti la primera.
- **Eliminar una foto** no pregunta: desapareix a l'instant de l'experiència, de la galeria, del visor i de la portada, i torna amb «Desfer» durant 5 s (`useUndoableRemoval`). Quan caduca s'esborra al servidor i `dropMedia` (`hooks/mediaInvalidation.ts`) la treu de totes les còpies de la cache, perquè no reaparegui mentre es tornen a demanar. Si falla, torna a sortir i s'avisa. Eliminar una experiència fa el mateix amb totes les seves fotos (`isHidden`, `features/shared/refugeView.ts`).
- **Condicions** per publicar: plegades dins d'un desplegable, sobre el botó.
- Triar fotos no demana cap permís: es fa amb el selector del sistema.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
> Feature `images` (octubre 2026): pujada amb **URL PUT prefirmada** a `quarantine/` + `confirm`; el backend recodifica (neteja EXIF/GPS), genera miniatura i blurhash. Contracte: [integrations/backend-api.md §Mitjans](../integrations/backend-api.md#mitjans-moderació-i-edat-feature-images).

## Peces
| Capa | Fitxer |
|---|---|
| Hook únic de pujada | `src/hooks/useMediaUpload.ts` (`pickMedia`, `pickAndUpload`, `uploadPrepared`, `rightsModalProps`, `progress`) |
| Servei | `src/services/MediaUploadService.ts` (llista blanca, compressió, `createUploadIntents`, `putFile`, `confirmUploads`, `uploadFiles`) |
| Declaració de drets | S'accepta amb les condicions; `MediaUploadService` envia `rights_confirmed` a cada intent |
| Invalidacions | `src/hooks/mediaInvalidation.ts` (`invalidateMediaQueries`, registre `queryKeys`) |
| Entrades UI | `RefugeDetailScreen.handleUploadPhotos` (carrusel, galeria buida) i `QuickActionsMenu` (prop `onAddPhoto`, delega al pare) |
| Renderitzat | `src/components/MediaImage.tsx` (`expo-image`), `src/components/MediaThumbnail.tsx` (miniatura / pòster / fallback `VideoThumbnail`) |
| Galeria | `src/screens/GalleryScreen.tsx` (graella de 3 columnes amb `thumb_url`) |
| Visor | `src/components/PhotoViewerModal.tsx` (imatge completa, menú ⋮) |
| Denúncia | `src/screens/ReportMediaScreen.tsx` (ruta de pila `ReportMedia`), `src/hooks/useMediaModerationQuery.ts` (`useReportMedia`), `src/services/MediaModerationService.ts`, `src/utils/mediaReportReasons.ts` |
| Esborrat | `useDeleteRefugeMedia` (`src/hooks/useRefugeMediaQuery.ts`) → `RefugeMediaService.deleteRefugeMedia` |
| Admin | `src/screens/MediaReportsScreen.tsx` (ruta `MediaReports`, des de Configuració) |

## Llista blanca i compressió (client)
- Picker (`expo-image-picker`): `mediaTypes: ['images','videos']` (avatar: `['images']`), màx. 10, `videoMaxDuration: 60`, `quality: 1`.
- `MediaUploadService.validateAsset`: MIME **i** extensió han de ser a la llista (`jpeg/jpg/png/webp/heic/heif`, `mp4/mov(quicktime)/webm`) i ser de la mateixa categoria; si no hi ha cap dels dos, es rebutja. Els rebutjats es resumeixen en un avís (`media.errors.rejectedTitle`) i **no s'envien mai**.
- Imatges: `expo-image-manipulator` → costat llarg ≤ 2048 px, WebP q 0.8 (`image/webp`); > 15 MB → `too_large`.
- Vídeos: `react-native-compressor` (`Video.compress`, H.264/MP4) amb `maxSize: VIDEO_MAX_LONG_EDGE` (1280 px de costat llarg; sense passar-l'hi, la llibreria el redueix a 640 px) si el mòdul natiu hi és. A 1280 px la llibreria posa entre 1,2 i 2 Mbps: uns 15 MB per minut com a màxim. El servidor no torna a comprimir (`-c copy`) **[FET]**; > 60 s → `too_long` (sense comprimir); > 50 MB després de comprimir → `too_large`. Sense mòdul natiu (Expo Go/web) es puja l'original si compleix els límits. Si la compressió d'una foto o d'un vídeo falla, no es puja (`compression_failed`): l'original pot dur la ubicació a dins.

## Diagrama — pujar

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant D as RefugeDetailScreen / QuickActionsMenu
    participant H as useMediaUpload
    participant S as MediaUploadService
    participant BE as Backend
    participant R2 as Cloudflare R2
    participant Q as QueryClient

    U->>D: Afegir foto
    D->>H: pickAndUpload({target:'refuge', refugeId, uid})
    alt primera pujada de la sessió
        H-->>U: RightsDeclarationModal (autoria + consentiment)
    end
    H->>H: permís + picker (imatges i vídeos)
    H->>S: prepareAsset (llista blanca → compressió)
    H->>S: uploadFiles
    S->>BE: POST /api/media/upload-intents/ {target, refuge_id, rights_confirmed, files[]}
    alt 403 age_not_confirmed / user_blocked / not_owner
        BE-->>H: error amb codi → alerta específica
    end
    BE-->>S: {uploads:[{upload_id, put_url, headers}]}
    loop per fitxer
        S->>R2: PUT put_url (headers retornats, SENSE Bearer, amb progrés via `createUploadTask` de `expo-file-system/legacy`)
    end
    S->>BE: POST /api/media/upload-intents/confirm/ {upload_ids}
    BE-->>S: {uploaded: MediaItem[], failed: [{upload_id, reason}]}
    H->>Q: invalida refuges/detail, refugeMedia, experiences/refuge, refuges/list, users/detail/uid
    H-->>U: èxit o resum de fallades per motiu
```

## Diagrama — denunciar i esborrar (menú ⋮)

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant PV as PhotoViewerModal
    participant RM as ReportMediaScreen
    participant BE as Backend

    U->>PV: ⋮ (cantonada superior dreta)
    alt no és l'autor
        U->>PV: Denunciar → tanca el modal i navega a ReportMedia {refugeId, mediaKey}
        U->>RM: motiu (16, agrupats) + detalls (obligatoris per «other», ≤1000) + bona fe
        RM->>BE: POST /api/media/reports/
        BE-->>RM: 201 · 403 (pròpia foto) · 409 (ja denunciada)
    end
    alt autor, creador de l'experiència o admin
        U->>PV: Eliminar → confirmació → useDeleteRefugeMedia
        PV->>BE: DELETE /api/refuges/{id}/media/{key}/
    end
```

## Visualització
- `MediaImage` (expo-image): `cacheKey` = clau R2 (`key` o `key#thumb`), així la cache a disc sobreviu al canvi de URL prefirmada; `placeholder` = `blurhash`; `cachePolicy="disk"`.
- Galeria/carrusel: `thumb_url`; visor: `url` completa (`contentFit="contain"`); vídeos nous: pòster (`thumb_url`) amb icona ▶; vídeos antics sense pòster: primer fotograma amb `expo-video`.
- **Reproductor** (`src/features/shared/VideoPlayer.tsx`, també a la revisió de denúncies): `expo-video` sense els controls del sistema. Només hi ha pausa, 10 s enrere, 10 s endavant i «temps / total». Mentre es reprodueix els controls s'amaguen als 3 s, i un toc els torna **[FET]**.
- **Portada en triar un vídeo**: `MediaUploadService` la treu del vídeo comprimit (`createVideoThumbnail`) i la posa a `PreparedMediaFile.poster`; `MediaTiles` l'ensenya. És un fitxer de `cache/thumbnails`, que `clearPicked` esborra: a la cua sense connexió pot no ser-hi. Si no se'n pot treure cap, el vídeo es puja igual **[FET]**.
- Items antics (sense `thumb_url`, `blurhash`, `media_type`): fallback a `url` i detecció de vídeo per extensió **[FET]**.

## Gotchas i bugs
- El `<Modal>` del visor queda sempre per sobre de la pila: cal **tancar-lo abans de navegar** a `ReportMedia` **[FET]**. Si el detall del refugi és un overlay d'`AppNavigator`, s'amaga mentre `ReportMedia`/`MediaReports` és al cim de la pila (`ROUTES_ABOVE_OVERLAYS`) **[FET]**.
- Els permisos del menú ⋮ (`getPhotoMenuPermissions`) són visuals; el backend autoritza (403) **[FET]**.
- El correu de contacte per a recursos és un placeholder (`src/config/legal.ts`) **[FET]**.
- `react-native-compressor` és natiu: cal un build EAS/dev client nou; a Expo Go els vídeos es pugen sense recomprimir **[FET]**.
- El backend és autoritatiu (magic bytes, recodificació): la compressió del client només estalvia dades **[INFERÈNCIA de disseny]**.
