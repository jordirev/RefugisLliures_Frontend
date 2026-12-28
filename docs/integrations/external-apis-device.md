# Integració — APIs externes menors i capacitats del dispositiu

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

## Serveis web externs
| Servei | Ús | On |
|---|---|---|
| ~~Open-Elevation~~ | Ja **no** es crida des del client (RGPD): l'altitud es demana al backend (`GET /api/refuges/elevation/`, que consulta Open-Elevation i, si falla, Open-Meteo) | `RefugisService.getElevation`, `RefugeFormScreen` |
| Windy | Enllaç extern de meteo | `src/features/refuge/components/InfoSection.tsx` |
| Wikiloc | Enllaç de rutes | `src/features/refuge/components/InfoSection.tsx` |
| ~~Unsplash~~ | Ja **no** s'usa (RGPD): la imatge per defecte és una il·lustració local segons el tipus de refugi (`src/assets/images/refuge-types`) | `src/features/shared/refugeView.ts` |
| WhatsApp / Telegram | Enllaços de grup de renovations (validats per regex) | `src/features/renovations/renovationView.ts` |
| pyrenees-refuges.com, refuges.info | Fonts de dades citades | `src/features/profile/screens/AboutScreen.tsx` |

Cap d'aquests serveis requereix clau **[FET]**. Disponibilitat i límits d'Open-Elevation: **[NO VERIFICAT]**. Open-Meteo (de reserva al backend, PR 108) és gratuït només per a ús no comercial: si l'app portés anuncis o subscripcions caldria pagar-lo o canviar-lo. Demana que se'l citi, amb Copernicus (`AboutScreen`), i guarda registres 90 dies (`legal.providers.p8`).

## Permisos d'Android
L'app només demana la **ubicació**, i només quan algú toca «La meva ubicació». `app.config.js` bloqueja els que afegirien les llibreries (càmera, micròfon, lectura de fotos i vídeos) amb `blockedPermissions` **[FET]**. El mode de desenvolupament en demana un de més, el de la xarxa local, que no va a la versió publicada.

## Capacitats natives
| Capacitat | Llibreria | On |
|---|---|---|
| Ubicació | `expo-location` (última posició coneguda primer i GPS després; permís foreground, només el diàleg natiu d'Android; sense popup propi) | `src/repositories/http/deviceLocation.ts`; plugin a `app.config.js:76-81` |
| Galeria (fotos/vídeos) | `expo-image-picker` | `src/features/shared/useMediaPicker.ts` |
| Avatar | `expo-image-picker`, sense retall previ | `src/features/profile/screens/ProfilePhotoScreen.tsx` |
| Compressió de vídeo | `react-native-compressor` 2 (reescrit amb Nitro Modules: requereix `react-native-nitro-modules` i build nativa nova; el config plugin `"react-native-compressor"` d'`app.config.js` continua existint i és un no-op; l'API `Video.compress`/`getVideoMetaData` no ha canviat) **[FET]**; comportament natiu al dispositiu **[NO VERIFICAT]** | `src/services/MediaUploadService.ts` (`loadCompressor`) |
| Fitxers GPX, KML i PDF | `expo-file-system` (SAF a Android) i `expo-sharing` (iOS) | `src/features/shared/saveFile.ts` |
| Full del refugi i còpia de les dades en PDF | `expo-print` (HTML → PDF, al mateix telèfon), `expo-asset` (lletres) i `Image.loadAsync` d'`expo-image` | `src/features/shared/pdf/` (comú), `src/features/refuge/pdf/`, `src/features/profile/pdf/` |
| Pantalla d'arrencada | `expo-splash-screen` (connector a `app.config.js`): el logo blanc sobre el verd fosc, igual que el `Splash` que pinta React després | `app.config.js`, `src/shell/navigation/RootNavigator.tsx` |
| Connectivitat | `@react-native-community/netinfo` | `src/features/shared/useConnectivity.ts`, `src/features/shared/outbox.ts` |
| Emmagatzematge local | `@react-native-async-storage/async-storage` | idioma (`src/i18n/index.ts:22,56`), cache de mapes |
| Vídeo | `expo-video` | plugin a `app.config.js:83` |

`expo-image-manipulator` s'usa amb l'API nova (`ImageManipulator.manipulate(...).renderAsync()/saveAsync()`, no el `manipulateAsync` obsolet) **[FET]**; `expo-auth-session` i altres dependències sense ús s'han eliminat. Hi ha un mock `__mocks__/@react-native-clipboard/clipboard.js` però el paquet no és a `package.json` ni s'usa a `src/` **[FET]**.
