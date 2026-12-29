# Flux 13 — Notificacions push

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

Només Android **[FET]**. Què s'avisa i a qui: `docs/flows/16-push-notifications.md` del backend.

## Permís
- No es demana en obrir l'app, sinó després d'apuntar-se a una reforma o crear-la, preguntar un dubte, enviar una proposta o apuntar una visita (`offerNotifications`, `src/hooks/usePush.ts`). Quan s'ha dit que no dues vegades, Android ja no ho torna a preguntar.
- **Configuració → Notificacions** té un interruptor per tipus. Són del compte: valen per a tots els seus mòbils. Si falta el permís, ho diu i deixa donar-lo o obrir els ajustos.

## Registre del mòbil
`usePushRegistration` (`RootNavigator`) envia el token de Firebase al backend quan hi ha sessió i permís, en tornar a l'app i si el token canvia. En tancar la sessió o canviar de compte, `sessionCleanup` esborra el token i demana a Google que esborri l'identificador de la instal·lació (`deleteInstallations`; Google hi té 180 dies). En eliminar el compte passa el mateix, perquè també tanca la sessió. Si falla o no hi ha connexió, l'eliminació del compte no se'n ressent i es torna a provar en obrir l'app **[FET]**. Un altre mòbil del compte ho fa quan s'hi obre l'app i la sessió ja no val **[INFERÈNCIA]**.

## Tocar un avís
El de reforma acabada (`renovation_finished`) obre la reforma, on hi ha el botó per penjar fotos.

Cada avís porta `path`, una ruta de `src/shell/navigation/linking.ts`, i s'obre com un enllaç: amb l'app tancada, per `getInitialURL`; amb l'app oberta, per `subscribe`. Abans s'invaliden les dades d'aquell tipus (`refreshAfter`), que podrien ser les d'abans del canvi.

**Canviar una ruta de `linking.ts` trenca els avisos** si no es canvia també al backend.

## Peces
`src/repositories/http/devicePush.ts` (únic fitxer que toca `expo-notifications`) · `src/services/NotificationsService.ts` · `src/hooks/usePush.ts` · `src/features/profile/screens/NotificationsScreen.tsx`. Integració: [firebase-cloud-messaging.md](../integrations/firebase-cloud-messaging.md).
