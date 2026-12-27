# Integració — Firebase Cloud Messaging

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

- `expo-notifications` amb el token natiu de Firebase (`getDevicePushTokenAsync`), sense el servei de push d'Expo. És natiu: **cal una build nova**; no funciona a Expo Go ni al web.
- Fa servir el `google-services.json` que ja hi ha. L'app no necessita cap clau més.
- `app.config.js`: icona (`assets/notification-icon.png`, blanca i transparent, com demana Android), color i canal `avisos`. El nom del canal ha de ser el mateix que `ANDROID_CHANNEL` del backend i `CHANNEL` de `devicePush.ts`.
- `@react-native-firebase/installations`: només per esborrar l'identificador de la instal·lació en tancar la sessió (RGPD). Esborrar el token no l'esborra.
- `firebase_messaging_auto_init_enabled` és `false` (`withoutPushAutoInit`, `app.config.js`): si no, Firebase crea l'identificador en obrir l'app encara que ningú hagi activat les notificacions, i el torna a crear després d'esborrar-lo.
- A la consola ha d'estar activada «Firebase Cloud Messaging API (V1)» **[FET]** (comprovat el 27/12/2026).
- Si algú força l'aturada de l'app des dels ajustos, Android no li'n lliura cap fins que la torna a obrir.
- iOS: falten el compte d'Apple i la clau APNs. `isSupported` hi és `false` i la pantalla no surt.

## Provar-ho
Cal un telèfon amb la build nova i el backend amb la migració de `notifications` aplicada. Apunta't a una reforma, accepta el permís, tanca l'app i, des d'un altre compte, canvia'n les dates.
