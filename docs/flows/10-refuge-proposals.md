# Flux 10 — Crear, editar i eliminar refugis via propostes, i revisió admin

## Interfície actual (desembre 2026)
- **Pantalles** (`src/features/proposals`): `RefugeFormScreen` (cinc passos), `EditRefugeScreen`, `RefugePointScreen`, `DeleteRefugeScreen`, `MyProposalsScreen`, `ManageProposalsScreen`, `ProposalScreen`, `RejectProposalScreen`.
- **Hooks**: `useProposal`.
- A «Refugi nou» l'esborrany es conserva fins que s'envia. Si n'hi ha un a menys de 500 m, la seva targeta n'obre la fitxa, i enrere torna al mateix pas. «No, és un altre» deixa al mapa i no torna a preguntar per aquell refugi (`dismissedIds`), però sí per un altre de proper; només «És aquí» passa al pas següent. **Sense cobertura**, un refugi nou i una correcció de la fitxa van a la [bústia de sortida](../ARCHITECTURE.md#sense-connexió); mentrestant surten a «Les meves propostes» (`UnsentCards`). Un refugi que no s'ha pogut enviar es pot obrir al formulari per revisar-lo. Regió i municipi s'omplen amb el refugi més proper (menys de 5 km) i l'altitud amb `GET /refuges/elevation/`, tot marcat com a aproximat. Moure el punt treu l'altitud suggerida (l'escrita a mà es queda); mentre la nova no arriba, el refugi compta com a incomplet i ho resol el servidor. Una correcció envia només el que ha canviat (`correctionOf`). Les places per dormir es posen amb el comptador de les visites (`PlacesStepper`): «–» vol dir que no se sap i s'envia buit, que no és el mateix que zero. Les coordenades es poden corregir escrivint-les o al mapa: `RefugePointScreen` s'obre on és ara el refugi i torna el punt a `EditRefuge` amb `popTo` i paràmetres. El mapa amb la marca (`PointPicker`, `usePointPicker`) és el mateix que el del primer pas de «Refugi nou» (`PlaceStep`).
- **Per revisar** (`to_check`): si un refugi nou es fa sense connexió (o no s'ha pogut saber l'altitud), s'envia amb `complete_missing` (`completeMissing`) i el servidor omple municipi, regió i altitud que faltin, sense trepitjar el que s'ha escrit. La proposta queda `to_check` i n'avisa l'autor. A `ProposalScreen` (`ProposalCheck`) l'autor repassa aquests tres camps (`PlaceCheck`; els que diu `fields_to_check`, i tots tres si mou el punt, tenen el requadre groc, i verd amb el valor d'abans i el botó de desfer en canviar-los), pot canviar tota la resta (`DraftSections`, compartit amb corregir un refugi) i el comentari, i l'accepta o la cancel·la des del peu. Cancel·lar és d'un sol toc i es pot desfer cinc segons (`useUndoableRemoval`): fins aleshores no s'envia, i si es desfà es conserva el que s'hi havia escrit (`queryKeys.cancelledEdits`). El punt es tria a `ProposalPoint` i torna a la proposta. Només s'envia el que canvia (`useConfirmProposal` → `POST /refuges-proposals/{id}/confirm/`); passa a `pending` i ja no es pot canviar (409 `proposal_already_confirmed`); 409 `possible_duplicates` si el nom o el punt nous són els d'un refugi que ja hi és. Als set dies hi passa sola. Els administradors no la veuen fins aleshores **[FET]**. `completeMissing` es desa amb la bústia: el cos ha de ser el mateix a cada intent perquè valgui la `Idempotency-Key`.
- El **tipus** és obligatori i comença a «No guardat»; l'**estat** és opcional i es treu tornant-lo a tocar. Anar enrere anima els passos al revés.
- Les referències d'aquest document a `src/screens` i `src/components` descriuen la interfície **anterior**, esborrada el desembre de 2026 (és a l'historial de git). Serveis, endpoints, claus de cache i regles de negoci continuen vigents.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de config externa.

Els usuaris no modifiquen refugis directament: envien **propostes** que un admin aprova o rebutja. Els hooks `useCreateRefuge/useUpdateRefuge/useDeleteRefuge` de `src/hooks/useRefugesQuery.ts:76-130` només llancen "Use RefugeProposalsService..." **[FET]**.

## Peces
| Acció | Entrada | Hook | Servei → endpoint |
|---|---|---|---|
| Crear | `SearchBar` "+" → `src/screens/CreateRefugeScreen.tsx` + `src/components/RefugeForm.tsx` (`mode="create"`) | `useCreateRefugeProposal` | `proposalCreateRefuge` → `POST /api/refuges-proposals/ {action:'create', payload, comment}` |
| Editar | Detall → `src/screens/EditRefugeScreen.tsx` + `RefugeForm` (`mode="edit"`) | `useUpdateRefugeProposal` | `proposalEditRefuge` → `{refuge_id, action:'update', payload (només canvis), comment}` |
| Eliminar | QuickActions → `src/components/DeleteRefugePopUp.tsx` → `AppNavigator.handleConfirmDelete` (75-111) | `useDeleteRefugeProposal` | `{refuge_id, action:'delete', comment}` |
| Les meves | Settings → `Proposals {mode:'my'}` → `src/screens/ProposalsScreen.tsx` | `useMyProposals` | `GET /api/my-refuges-proposals/?status=` |
| Admin | Settings (si `isUserAdmin()`) → `Proposals {mode:'admin'}` | `useProposals` | `GET /api/refuges-proposals/?status=&refuge-id=` |
| Cancel·lar / eliminar la pròpia | `ProposalScreen` → `WithdrawProposal` | `useCancelProposal` / `useRemoveProposal` | `POST .../{id}/cancel/` · `DELETE .../{id}/` |
| Aprovar / rebutjar | `src/screens/ProposalDetailScreen.tsx` (+ `RejectProposalPopUp`) | `useApproveProposal` / `useRejectProposal` | `POST .../{id}/approve/` · `POST .../{id}/reject/ {reason}` |

Servei: `src/services/RefugeProposalsService.ts`; hooks: `src/hooks/useProposalsQuery.ts`; mapper: `src/services/mappers/RefugeProposalMapper.ts`; `mapPartialRefugiToDTO` (`src/services/mappers/RefugiMapper.ts:191-212`) converteix booleans d'`info_comp` a 0/1.

## Diagrama — crear proposta i aprovar-la

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuari
    participant F as RefugeForm
    participant H as useCreateRefugeProposal
    participant S as RefugeProposalsService
    participant BE as Backend
    participant A as Admin
    participant PD as ProposalDetailScreen
    participant HA as useApproveProposal
    participant Q as QueryClient

    U->>F: omple formulari (validateForm)
    F->>H: mutate({payload, comment})
    H->>S: proposalCreateRefuge → createProposal
    S->>BE: POST /api/refuges-proposals/
    alt 400
        S-->>F: Error "Dades invàlides: camp: msg"
    end
    H->>Q: afegeix la proposta a les llistes pending en cache
    F-->>U: alerta d'èxit → goBack

    A->>PD: obre proposta (params de navegació)
    A->>PD: Aprovar
    PD->>HA: mutate(id)
    HA->>Q: onMutate optimista (treu de pending, afegeix a approved)
    HA->>S: POST /api/refuges-proposals/{id}/approve/
    alt error
        HA->>Q: rollback
    else ok
        HA->>Q: refetch actives + invalida refuges / renovations / users segons action
    end
```

## Validacions (`RefugeForm.validateForm`, 291-404)
Nom obligatori (≤100 al formulari; el backend admet 255); lat/long amb ≥3 decimals i sense comes; altitud 0–8800 (backend 0–8848); places enter 0–2³¹−1; descripció i comentari ≤3000 (backend: comentari ≤4000); enllaços **només `http://`/`https://`**, ≤2048 caràcters i sense repetits (el backend els rebutja amb 400; `www.` ja no s'accepta). Editar requereix comentari ≥50 caràcters i que hi hagi canvis. Eliminar i rebutjar requereixen ≥50 caràcters; el motiu de rebuig té un màxim de **2000** (`RejectProposalPopUp`).

## Errors del contracte (backend PostgreSQL)
- **POST crear, 409 `possible_duplicates`** (només `action: create`): `{error, code, message, possible_duplicates:[{id,name,distance_m}]}`, ordenats per distància (≤500 m, nom semblant). `RefugeProposalsService.createProposal` llança `PossibleDuplicatesError` (`.duplicates`); `RefugeForm` mostra una alerta amb "Nom — N m" i botons per obrir el detall del refugi (`onViewRefuge`, ≤3) i "Corregir la proposta". El formulari no es toca, així que es pot corregir o cancel·lar. Textos a `createRefuge.duplicates.*`.
- **Editar: restaurar valors originals**: en `mode="edit"`, cada camp modificat mostra un botó «↺» (`FieldResetButton`, `testID` `reset-<camp>`: nom, latitud, longitud, regió, departament, tipus, estat, altitud, places, descripció, serveis i enllaços) que el torna al valor original del refugi (`initialData`); desapareix quan el camp ja és igual a l'original i no es mostra mai en `create`. Restaurar l'altitud marca-la com a editada manualment perquè l'autocompletat per coordenades no la sobreescrigui. Text: `editRefuge.restoreOriginal` **[FET]**.
- **POST crear, 403 `user_blocked` / `age_not_confirmed`**: `ApiError` amb `code`; `RefugeForm` usa `submitErrorText` (`contentErrors.*`).
- **Aprovar, 409**: per `code`: `link_already_used` (enllaç d'un altre refugi; la proposta continua pendent), `refuge_not_found` (el refugi s'ha esborrat entretant) i, sense codi, proposta ja revisada (`already_reviewed`, missatge per defecte). `ProposalDetailScreen` mostra `proposals.errors.linkAlreadyUsed` / `refugeNotFound`.
- **`creator_uid` `'unknown'`** (usuari esborrat): no es consulta l'usuari; el detall i la targeta mostren "Usuari desconegut" (amb el comentari si n'hi ha). `comment` pot ser `null`.

## Revisió (`ProposalScreen`, `RejectProposalScreen`)
- `payload` es comprova en arribar (`services/mappers/proposalFields.ts`): els camps desconeguts o d'un altre tipus s'aparten a `unreadable_fields`, i la revisió n'avisa.
- També avisa dels camps de la proposta que algú altre ha canviat al refugi des que es va enviar i que aprovar-la tornaria a canviar (`outdatedFieldsOf`). Els equipaments i els enllaços no hi surten: el backend només n'aplica el que l'autor va canviar i conserva la resta.
- El motiu del rebuig surt en un `Note` amb títol: el títol en una línia i el motiu a sota, sencer. El rebuig automàtic (`refuge has been deleted`, text fix del backend) es tradueix amb `rejectionOf`.
- S'aprova i es rebutja l'id de la proposta que es veu. Rebutjar només s'ofereix a un admin i si encara està pendent.

## Retirar una proposta pròpia (`WithdrawProposal`)
- Pendent: «Cancel·lar la proposta» l'esborra. Rebutjada: «Eliminar la proposta» la treu de la llista (el backend en conserva el registre sense autor). Aprovada: no es pot retirar i el botó no surt. Demana dos tocs al mateix botó (`useTwoTaps`), com cancel·lar una reforma, i les conseqüències sempre surten a sota.
- Si algú la revisa mentrestant (`already_reviewed`), ho diu, ensenya el resultat i, si l'han rebutjat, torna a demanar confirmació, perquè eliminar-la ja és una altra acció.
- Un 404 amb codi `proposal_not_found` en cancel·lar o eliminar compta com a fet: el primer enviament havia arribat. Per això el botó es queda encara que la proposta ja no sigui a la llista. Un 404 sense codi és un error.
- Un estat que l'app no coneix es llegeix com a `pending` (`RefugeProposalMapper`): el servidor accepta cancel·lar qualsevol proposta sense revisar.
- Qui revisa una proposta que l'autor ha cancel·lat veu `propose.withdrawn`.

## Gotchas i bugs
- **Errors mostrats com a èxit**: a `RefugeForm.tsx:515-541`, qualsevol error amb "coord" al missatge mostra l'alerta d'**èxit** i torna enrere; un 400 del backend de tipus "Dades invàlides: coord: ..." es reportaria com a èxit **[FET]**. El mateix patró silencia errors a `AppNavigator.tsx:98-108` **[FET segons informe]**.
- **Hook condicional**: `isAdminMode ? useProposals(...) : useMyProposals(...)` (`ProposalsScreen.tsx:66-68`) **[FET]**.
- Pull-to-refresh d'admin amb filtre "tots" escriu a `['proposals','list']` mentre la query viva té una altra clau → la llista visible no s'actualitza (`useProposalsQuery.ts:51-59` vs `14-19`) **[INFERÈNCIA sobre el hash de claus]**.
- `EditRefugeScreen` navega a `'RefugeDetails'` (la ruta és `'RefugeDetail'`) (`EditRefugeScreen.tsx:70`) **[FET]**.
- El rol admin a la UI només decideix si es mostra l'opció; la protecció real és el 403 del backend. Les pantalles confien en el param `mode` **[FET]**.
- `ProposalDetailScreen` llegeix la proposta dels params de navegació → no reflecteix canvis de cache; `payload` es deixa com a DTO (0/1) mentre `refuge_snapshot` es mapeja **[FET]**.
- Bloc d'actualització de llistes de propostes copiat 5 vegades a `useProposalsQuery.ts` **[FET]**.
- Etiqueta `'Admin'` fixa quan `reviewer_uid == null` i el motiu és "refuge has been deleted" (`ProposalDetailScreen.tsx:768`) — depèn del text exacte del backend **[FET]**.
