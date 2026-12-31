# Flux 6 — Renovations (reformes)

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/renovations`): `RenovationsScreen`, `RenovationScreen` (visitant, apuntat i organitzador), `RenovationFormScreen`, `RenovationResultScreen`.
- **Hooks**: `useRenovationDetail`.
- «Totes» i «Les meves» es canvien amb els botons de dalt o lliscant (`SwipePages`), igual que a Desats.
- **Qui hi va**: fins a 5 cares solapades (`AvatarStack`); si són més, 4 i un número. Només qui organitza pot tocar-les per veure la llista i treure gent. És visual: el permís el comprova el backend.
- **Reformes ja completades**: a «Les meves», plegades en una línia (`useFinishedRenovations`, `GET /renovations/finished/`), de la més recent a la més antiga. La seva fitxa (`renovation-over`) és només de lectura: ni canviar-ne les dates, ni cancel·lar, ni treure gent, ni apuntar-s'hi. Qui l'organitzava hi té un llapis per explicar què es va fer. Acabada vol dir que té `finished_at` o que `fin_date` és anterior a avui **a Madrid** (`isOver`), com al servidor. La línia és sempre l'última i, en obrir-la, no es mou de lloc ni gira la fletxa (`steady`). Les targetes (i les fotos) no es munten fins que es desplega. Un servidor sense aquesta ruta (404) dona una llista buida.
- **«Ja s'ha acabat la reforma»**: qui l'organitza la pot tancar des del primer dia (`hasStarted`). Un sol toc obre la pantalla per explicar com ha anat; no es tanca ni s'avisa ningú fins al botó final d'allà. `POST /renovations/{id}/finish/` posa la data final a avui i avisa tothom, qui organitza inclòs; no es pot desfer. Si no ho fa, el servidor la tanca quan passa la data ([flux 13](13-push-notifications.md)). Les dates d'una d'acabada no es poden canviar (409 `renovation_finished`).
- **Explicar com ha anat** (`RenovationResultScreen`, `reforma/:id/com-ha-anat`): dos passos opcionals, el text de què es va fer i les fotos. Un cop tancada, un toast ho diu i diu a quants apuntats s'avisa (`reform.finished_*`); si alguna foto falla o espera connexió, surt el toast de les fotos. Tot s'envia amb el botó final, en aquest ordre: text, tancament i fotos (el servidor només n'accepta un cop acabada). Sortir amb la creu no canvia res. Si alguna part falla, tornar-hi només envia el que faltava. Després s'hi entra amb el llapis de la fitxa, també si s'ha tancat sola per data. Només per a qui l'organitza i un cop començada; si no, porta a la fitxa.
- **Com ha quedat** (`RenovationPhotos`): les fotos del refugi amb el `renovation_id` d'aquesta reforma, a la fitxa acabada. Les veu tothom; el botó per afegir-ne hi és sempre, també quan ja n'hi ha, i només surt a qui hi va anar i a qui l'organitzava (el servidor ho torna a comprovar: 403 `not_participant`). Obren el visor només entre elles ([flux 9](09-refuge-photos-gallery.md)).
- **Què farem** i **Què cal portar** surten igual a les tres vistes (visitant, apuntat i organitzador); sense material, el segon apartat no hi és.
- **Botó del grup** (`GroupButton`): el veuen qui hi va i qui l'organitza, que són els únics a qui el backend retorna `group_link`.
- **«Treure» algú** demana dos tocs al mateix botó (`useTwoTaps`): el primer el posa vermell amb «Toca per confirmar» durant 4 s, i el segon la treu, amb el «Desfer» de sempre. Un toc abans de 0,6 s no compta i torna a començar l'espera: tocar molt de pressa no confirma mai. Si se'n treuen dues seguides, cada una té el seu «Desfer». Desplaçar la pantalla, plegar la llista, sortir o tocar-ne un altre ho anul·la.
- **«Cancel·lar la reforma»**: un sol toc, amb «Desfer» 5 s (`useUndoableRemoval`). L'esborrat s'envia quan caduca o en passar l'app a segon pla, i fins llavors no s'avisa ningú; desfer-ho no crida el servidor. Mentrestant no surt enlloc (`useOpenRenovations`). Si l'enviament falla, ho diu i la reforma torna a sortir. Abans de cancel·lar-la o d'acabar-la s'envia qui s'hagi tret i encara es pugui desfer.
- **«No hi podré anar»** es pot desfer durant 5 s (`useUndoableRemoval`), com treure algú: la baixa s'envia quan caduca. Mentrestant la fitxa, la llista i el recompte ja la donen per feta (`useRenovationPeople`), i «Apuntar-m'hi» la desfà sense cridar el servidor, perquè qui organitza no rebi un avís repetit. Si l'app passa a segon pla o es tanca la sessió abans dels 5 s, la baixa s'envia de seguida i ja no es pot desfer (`sendPendingRemovals`). Només es perd si el sistema mata l'app en primer pla.
- En triar el refugi al formulari, en surt la targeta; en tocar-la s'obre la fitxa i enrere torna al formulari.
- **Avís a la fitxa del refugi**: des de 14 dies abans fins que acaba (`soonAt`, [flux 8](08-refuge-detail.md)).
- El material és un sol text: cada línia surt com una fila. L'enllaç del grup s'accepta de qualsevol aplicació i avisa si no porta cap invitació (`renovationView.ts`). El nom de l'aplicació surt del lloc exacte on porta l'enllaç, que també s'ensenya sota el botó (`src/utils/links.ts`). Compartir una reforma és una funció nova.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

És el **domini de referència** del patró de capes del frontend (vegeu [ARCHITECTURE §3](../ARCHITECTURE.md)).

## Peces
| Capa | Fitxer |
|---|---|
| Llista (tab) | `src/screens/RenovationsScreen.tsx` |
| Crear / editar | `src/screens/CreateRenovationScreen.tsx`, `src/screens/EditRenovationScreen.tsx`, `src/components/RenovationForm.tsx` |
| Detall | `src/screens/RenovationDetailScreen.tsx` (ruta registrada com **`RefromDetail`**, `src/components/AppNavigator.tsx:211`) |
| Targeta | `src/features/renovations/components/RenovationCard.tsx`: portada del refugi de fons (`useCover`: foto o dibuix del tipus) i les dades a sobre, amb `PhotoCaption`; el dibuix puja una mica perquè el text no el tapi **[FET]** |
| Hooks | `src/hooks/useRenovationsQuery.ts` |
| Servei | `src/services/RenovationService.ts` |
| DTO / mapper / model | `src/services/dto/RenovationDTO.ts`, `src/services/mappers/RenovationMapper.ts`, `src/models/index.ts:93` |

## Diagrama — crear

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant CS as CreateRenovationScreen
    participant F as RenovationForm
    participant H as useCreateRenovation
    participant S as RenovationService
    participant BE as Backend
    participant Q as QueryClient

    U->>CS: FAB + (tab Renovations)
    CS-->>U: alerta informativa a cada focus
    U->>F: refugi (autocompletar), dates, descripció, materials, enllaç grup
    F->>F: valida (dates vs avui Madrid, ini ≤ fin, 1000/500 caràcters, enllaç http(s) ≤ 2048)
    CS->>H: mutate(CreateRenovationRequest)
    H->>S: createRenovation
    S->>BE: POST /api/renovations/
    alt 409 solapament
        S-->>CS: Error + overlappingRenovation
        CS-->>U: alerta amb opció de veure la solapada
    else 403 user_blocked / age_not_confirmed
        S-->>CS: ApiError(code) → missatge traduït
    else 404 refugi inexistent
        S-->>CS: ApiError(code not_found)
    else 400
        S-->>CS: Error amb details concatenats
    else 201
        H->>Q: invalida ['renovations'], ['renovations','refuge',rid], ['users','detail']
        CS->>CS: navigate('RefromDetail', {renovationId})
    end
```

## Diagrama — unir-se / sortir / esborrar

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant RD as RenovationDetailScreen
    participant H as hooks de mutació
    participant S as RenovationService
    participant BE as Backend

    U->>RD: Unir-me
    RD->>H: useJoinRenovation.mutate(id)
    H->>S: POST /api/renovations/{id}/participants/ {}
    U->>RD: Sortir / Expulsar participant
    RD->>H: useLeaveRenovation.mutate({renovationId, participantUid})
    H->>S: DELETE /api/renovations/{id}/participants/{uid}/
    U->>RD: Eliminar (creador)
    RD->>H: useDeleteRenovation.mutate({id, refugeId})
    H->>S: deleteRenovation(id)
    S->>BE: DELETE /api/renovations/{id}/
```

## Passos
- Llista: `useRenovations()`; separa "les meves" (creador o participant) de la resta (`RenovationsScreen.tsx:45-82`).
- Detall: carrega renovation, refugi, creador i participants (`RenovationDetailScreen.tsx:61-76`); l'enllaç de grup es mostra **quan el backend el retorna** (creador, participants i admins; per a la resta la clau s'omet) i s'obre amb `Linking.openURL`. L'etiqueta és WhatsApp/Telegram segons el domini o, per a qualsevol altre enllaç http(s), el text genèric `renovations.join_group_link` **[FET]**.
- Servei: `GET /renovations/` (46-61), `GET /renovations/{id}/` (67-86), `POST` (118-154), `PATCH` (168), `DELETE` (209), join/leave (237-301).

## Gotchas i bugs
- Esborrar renovation: `deleteMutation.mutate({ id, refugeId })` coincideix amb el tipus de `mutationFn` (`useRenovationsQuery.ts:108`) **[FET]**.
- Ruta amb errata `RefromDetail` (AppNavigator i 5 crides) mentre la pantalla es tipa com `'RenovationDetail'` (`RenovationDetailScreen.tsx:40`) **[FET]**.
- EditRenovation: el botó "veure solapada" del 409 obre la renovation actual (`EditRenovationScreen.tsx:112-117`) **[FET]**.
- `materials_needed` no es pot buidar en editar (s'envia `undefined` i `JSON.stringify` l'elimina, `RenovationForm.tsx:277-278`); >500 caràcters bloqueja l'enviament sense missatge (232-234) **[FET]**.
- `getRenovationById` converteix qualsevol error en `null` → "Renovation not found" (`RenovationService.ts:82-85`) **[FET]**.
- Join/leave no invaliden `['users','detail']` tot i que el backend canvia `num_renovated_refuges` **[FET]**.
- `Linking.openURL` sense `catch` ni `canOpenURL` (`RenovationDetailScreen.tsx:112`, `RenovationCard.tsx:46`) **[FET]**.
- `expelled_uids` ja no es retorna mai: no és al DTO, al model ni al mapper. Si un usuari expulsat intenta unir-se, el backend respon 403 i `RenovationService.joinRenovation` llança `ApiError` amb `code: 'expelled'` (missatge `contentErrors.expelled`) **[FET]**; el codi exacte que envia el backend per a «expulsat» no s'ha verificat (el servei el dedueix de qualsevol 403 sense `user_blocked`/`age_not_confirmed`) **[INFERÈNCIA]**.
- Contracte PostgreSQL (vegeu [backend-api](../integrations/backend-api.md#contracte-de-visites-reformes-i-dubtes-postgresql)): `group_link` és opcional al DTO i al model (omès per a no participants i a les reformes passades d'un creador esborrat, `creator_uid: 'unknown'`) **[FET]**; crear/editar/unir-se poden respondre 403 `user_blocked`/`age_not_confirmed` (`submitErrorText` a Create/Edit/Detail) **[FET]**; `POST /renovations/` amb refugi inexistent → 404 (`code: 'not_found'`, missatge `contentErrors.refugeNotFound`) **[FET]**. L'app no fa servir `GET /refuges/{id}/renovations/`.
- Formulari (`RenovationForm.tsx`): reformes d'un sol dia permeses (`fin_date < ini_date` és l'únic error de data; el text `finDateBeforeIniDate` diu «no pot ser anterior»); l'enllaç de grup ha de ser `http://`/`https://` de ≤ 2048 caràcters (`groupLinkInvalid`, `groupLinkTooLong`). **S'ha eliminat la restricció prèvia a WhatsApp/Telegram** perquè el backend accepta qualsevol http(s) **[FET]** (decisió a confirmar).
- CreateRenovation queda a la pila després de crear (`CreateRenovationScreen.tsx:65`) **[FET]**.
