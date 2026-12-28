# Flux 4 — Refugis preferits i visitats

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/saved`): `SavedScreen` (Preferits, Visitats i Baixats). Es passa d'una a l'altra amb els botons o lliscant.
- **Hooks**: `useSavedLists`, `features/shared/useSavedRefuge`.
- Tocar el cor canvia a l'instant; si el servidor falla, torna enrere i ho diu. **Sense connexió** es queda canviat i s'envia després ([bústia de sortida](../ARCHITECTURE.md#sense-connexió)): marcar i desmarcar abans d'enviar-ho no envia res. Els preferits baixats surten a la llista encara que el servidor no respongui. En treure un refugi de la llista surt «Desfer» (`useRestoreSaved`).
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.
- Preferits, Visitats i Baixats es canvien amb els botons de dalt o lliscant (`SwipeTabs`): la peça dels botons segueix el dit.
- Només es demana la llista que es veu (`useSavedLists(list)`); les del costat ensenyen l'esquelet fins que s'hi entra. En anar i tornar no es torna a demanar res si no ha canviat ni han passat 9 minuts, i estirar avall només recarrega la visible **[FET]**.
- **Desmarcar un visitat**: el botó rodó de la targeta, a Visitats (`useUnmarkVisited`). Desapareix a l'instant de la llista, del resum i del perfil (`useVisitedIds`), i «Desfer» el torna amb el dia que tenia. Fins que passen els 5 s de `useUndoableRemoval` no s'envia `DELETE /users/{uid}/visited-refuges/{id}/`. Sense connexió queda a la bústia com a `visited` amb `date: null`, i substitueix la marca que encara esperés. Si mentrestant s'hi torna a marcar, no es desmarca. Si es tanca l'app abans dels 5 s, continua visitat **[FET]**.
- **Baixats**: cada còpia es pot actualitzar, i n'hi ha un botó per actualitzar-les totes.
- **Sense connexió**, a Preferits i a Visitats només hi ha els refugis baixats (sols o amb la zona) que ho són per al compte obert: les baixades són del telèfon, i els ids, de cada sessió. Les llistes senceres no es desen. A Visitats no surt el dia, que només el sap el servidor, ni el resum, que seria fals.
- La foto de la targeta surt de la memòria del refugi si hi és (`useCover`): en esborrar-ne una, també canvia aquí.

## Peces
| Capa | Fitxer |
|---|---|
| Entrades UI | `src/screens/RefugeDetailScreen.tsx:133,280-288`, `src/components/RefugeCard.tsx:30,56-62`, `src/components/RefugeBottomSheet.tsx:58,103-109` (preferit); `src/components/QuickActionsMenu.tsx:72,139-145` (visitat) |
| Hooks de toggle | `src/hooks/useFavourite.ts`; visitat: `src/features/shared/useSavedRefuge.ts` |
| Mutacions/queries | `src/hooks/useUsersQuery.ts` (add/remove favourite 56-192, visited 217-353, llistes 38-49) |
| Servei | `src/services/UsersService.ts:166-356` |
| Llista | `src/screens/FavoritesScreen.tsx` |
| Estat global | `AuthContext.favouriteRefugeIds/visitedRefugeIds` (`src/contexts/AuthContext.tsx:49-50,81-82`) |

Hi ha **dues fonts de veritat**: els arrays d'IDs del context i la cache de React Query (`['users','detail',uid]`, `['users',uid,'favouriteRefuges']`, `['users',uid,'visitedRefuges']`) **[FET]**.

## Diagrama

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant C as RefugeCard / Detail
    participant H as useFavourite
    participant M as useAddFavouriteRefuge
    participant Q as QueryClient cache
    participant US as UsersService
    participant BE as Backend
    participant AC as AuthContext

    U->>C: toca el cor
    C->>H: toggleFavourite()
    H->>H: estat local optimista
    H->>M: mutateAsync({uid, refugeId})
    M->>Q: onMutate: cancel + snapshot + afegeix a users.detail.favourite_refuges
    M->>US: addFavouriteRefuge(uid, refugeId)
    US->>BE: POST /api/users/{uid}/favorite-refuges/ {refuge_id}
    alt !response.ok
        US-->>M: return null (NO llança)
    end
    M->>Q: onSuccess: si data, afegeix a la llista
    H->>AC: setFavouriteRefugeIds([...ids, refugeId]) (closure)
```

## Gotchas i bugs
- `UsersService` retorna `null`/`false` quan el servidor respon amb error; el repositori HTTP ho converteix en error (`orFail`) i la llista torna com estava **[FET]**.
- Errors silenciosos a `RefugeCard`, `RefugeBottomSheet` i `QuickActionsMenu` **[FET]**.
- `mapperUserRefugiInfoDTO` llança si falta `coord` (`src/services/mappers/RefugiMapper.ts:132-147`) i el servei ho converteix en `null` **[FET]**.
- `AppNavigator.handleToggleFavorite` és un no-op (`src/components/AppNavigator.tsx:58-68`) **[FET]**.

## Baixats: un refugi sencer sense connexió
- **Baixar**: fitxa › «Baixar el refugi» › «Baixar-lo per veure'l sense connexió» (`OfflineRow`, `InfoSection.tsx`). La mateixa fila el treu. A Desats › Baixats, el treu la paperera. Es pot desfer durant 5 s (`useUndoableRemoval`).
- **Què es desa** (`RefugeCopy`): fitxa, experiències, dubtes i les 10 fotos més noves (`COPY_PHOTOS`), sense vídeos. Cada foto es baixa amb el nom acabat en `.part` i es reanomena en acabar, perquè un tall no en deixi mitja. No es desa qui hi va ni el nom dels autors.
- **Amb una zona del mapa** (`withDownloads` › `offlineMap.download`): primer el mapa i després la fitxa de cada refugi de la zona, de tres en tres i amb 5 fotos (`ZONE_PHOTOS`). La còpia porta `zoneId`. No es toquen els refugis baixats un per un ni els que ja hi són, i per això es pot continuar una baixada a mitges. Si en falten, la zona ho diu (`needsRefuges`); també les que es van baixar quan només es desava el mapa. En treure la zona se'n van les seves còpies.
- **Sense connexió, o amb el servidor caigut**, no comença cap baixada, ni d'un refugi ni d'una zona: un missatge diu per què (`useObstacle`). Una zona tampoc no baixa cap tros de mapa si no arriba la llista de refugis.
- **A Baixats**, els d'una zona surten plegats sota el nom de la zona.
- **Límit**: 20 refugis dels baixats un per un (`MAX_COPIES`), uns 200 MB com a molt. Els de les zones no compten. A Desats es veu quants n'hi ha; un cop ple, la fila de la fitxa porta a Baixats per treure'n algun.
- **On**: `<documents>/refugis-baixats/<id>/`, amb les fotos i un `refuge.json` que s'escriu l'últim (`repositories/http/deviceCopies.ts`). És del telèfon i no del compte: no s'esborra en tancar la sessió.
- **Quan surt la còpia** (`repositories/downloads.ts`): sense connexió, si el servidor està caigut o falla o si triga més de 8 s. Amb connexió mana sempre el servidor, i en recuperar-la, o quan el servidor torna, es torna a demanar tot (`ConnectionFrame.tsx`).
- **Es posa al dia** sola en obrir la fitxa amb connexió si té més d'un dia.
- Sense connexió, la fitxa diu de quin dia és la còpia i amaga la setmana (qui hi va canvia cada dia). Desats s'obre per Baixats i els baixats surten també al mapa i a la llista.
- Un refugi que no és baixat, sense connexió, dona error. Abans es quedava carregant per sempre, perquè `getRefugiById` torna `null` també quan no hi ha xarxa.
