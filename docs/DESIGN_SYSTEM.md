# Sistema de disseny

> **[FET]** comprovat al codi. Viu a `src/design-system` i les pantalles l'importen només per `src/design-system/index.ts`.

## Capes
```
theme/       clar o fosc: ThemeProvider, useColors, themed + useThemed
tokens/      valors: palette → colors, typography, layout (spacing, radius, breakpoints), shadows, motion
icons/       traços de les icones i dels marcadors
primitives/  Text, Icon, Row/Column, Press i el bloqueig en confirmar (submit)
components/  Button, Field, Card, Calendar, Steps, Menu, Snackbar, RefugeCard, TabBar...
```
Cada capa només coneix les de sobre. El sistema de disseny no importa mai `features`, `repositories` ni `contexts`.

## Canviar una cosa a tot arreu
| Vull canviar | On |
|---|---|
| El verd de l'app | `BRAND_HUE` a `tokens/palette.ts`: tots els verds i neutres en surten (HSV) |
| Un color pel seu paper (error, avís, text suau...) | `tokens/colors.ts`: un valor a `light` i un a `dark` |
| El color d'un tipus o d'un estat de refugi | `kind` / `condition` a `tokens/colors.ts` |
| Una mida de lletra o la família | `tokens/typography.ts` |
| Espais, cantonades, amplada màxima, mida tàctil | `tokens/layout.ts` |
| La durada o la corba d'un moviment | `tokens/motion.ts` |
| Quant s'espera el servidor abans de desbloquejar | `SUBMIT_TIMEOUT_MS` a `tokens/motion.ts` |

`src/__tests__/unit_tests/design-system/architecture.test.ts` falla si una pantalla escriu un color a mà, se salta la porta d'entrada o crida un servei del backend.

## Clar i fosc
Cada color té dos valors amb el mateix nom i cap component no pregunta en quin mode és:
```tsx
const sheet = themed((colors) => StyleSheet.create({ card: { backgroundColor: colors.surface } }));
function Card() {
  const styles = useThemed(sheet);   // estils
  const colors = useColors();        // un color solt
}
```
- Segueix el mòbil, o el mode triat a Configuració › Aparença (`src/contexts/AppearanceContext.tsx`, desat al telèfon). Canvia amb l'app oberta sense perdre el que s'escriu.
- `brandDark` és un **fons** fosc amb text blanc; si el verd de marca és el text, `brandText`. Igual amb `dangerFill` i `warningFill` (fons) i `danger` i `warning` (text).
- Botó gris (`kind="neutral"`): el que es pot fer però no s'anima a fer, com continuar cap a eliminar el compte. El vermell es queda per a l'acció que ja no es pot desfer.
- `src/__tests__/unit_tests/design-system/colors.test.ts` falla si un text queda per sota de 4,5:1 en qualsevol dels dos modes.
- El mapa rep els colors amb `mapTheme`; vegeu [mapa](integrations/maps-leaflet-tiles.md).

## Confirmar contra el servidor
Tot el que espera el servidor fa servir `SubmitButton`:
```tsx
<SubmitButton label={t('visits.join')} validate={isValid} action={() => join(date)} onDone={goBack} errorText={errorText} />
```
- Mentre no contesta: el botó s'aclareix amb el loader al mig i no es pot tocar res més, ni «enrere» (botó del telèfon inclòs).
- El loader d'un botó només surt si l'espera passa de 300 ms (`duration.spinnerDelay`, `useDelayed`): una resposta ràpida no el fa parpellejar. Per canviar una icona per un loader, `BusyIcon`.
- Als 15 segons, o si falla, la pantalla es desbloqueja i el botó diu «Torna-ho a provar».
- Si falla perquè no hi ha connexió, o perquè la petició no arriba enlloc (`code: 'network'`), surt un avís i el botó queda com estava: no hi ha res a corregir.
- `errorText` tradueix l'error; si torna `null`, vol dir que la pantalla ja l'ensenya al seu camp.
- Les pujades de fitxers passen `timeoutMs={UPLOAD_TIMEOUT_MS}`.

Un gest petit i reversible (desar, marcar com a visitat) no bloqueja: canvia a l'instant i, si falla, torna enrere i ho diu. Eliminar tampoc no pregunta: es pot desfer durant 5 segons (`features/shared/useUndoableRemoval.ts`). Excepció: treure algú d'una reforma, que afecta una altra persona, demana a més dos tocs (`features/shared/useTwoTaps.ts`). Cancel·lar una reforma, que no es pot desfer, també. Els avisos amb «Desfer» s'apilen, cada un amb els seus 5 segons; la resta de missatges se substitueixen.

Un formulari amb canvis per desar pot aturar la sortida amb `features/shared/useUnsavedChanges.ts`: l'avís i «Sortir sense desar» surten al peu, damunt de «Desar», en text normal i botó gris: només «Desar» porta color. El que espera el servidor fora d'un `SubmitButton` passa per `useSendOrWarn`, que avisa si no hi ha connexió.

## Moviment
- Reanimated 4 amb animacions CSS. Els estils amb `animationName` van en un `const motion = {...} as any`, **fora** de `StyleSheet.create`, que només valida estils normals.
- Entrar i respondre: `easeOut`. Moure's d'un lloc a un altre: `easeInOut`. Plegar (`Fold`): `easeFoldAway`, perquè amb `easeOut` el que hi ha a sota puja de cop. Uns quants `DisclosureRow` seguits van dins d'un `Accordion`: en obrir-ne un es tanca l'altre. En obrir-ne un, el `Body` es desplaça just el que cal perquè es vegi sencer per sobre de la barra del sistema (`components/reveal.ts`).
- `Footer`: a totes les pantalles, el contingut passa per sota dels botons i s'esvaeix cap avall, sense franja opaca; de sota els botons fins a baix ja és sòlid. És un degradat i no un difuminat perquè es vegi igual a qualsevol Android. No té cap opció: el peu es mesura i `Body` deixa lloc al final perquè res no quedi tapat. El text del peu va sempre a `note` (text o component), que hi posa un fons sòlid al darrere. Una llista que no sigui un `Body` suma `useFooterSpace()` al `paddingBottom`; si dins d'una pantalla hi ha pàgines amb peus diferents, cadascuna va dins d'una `FooterArea`.
- Els camps fan el mateix: mentre s'hi escriu (`Field`) o en obrir-ne les opcions (`SelectField`, `DisclosureField`), el `Body` els ensenya sencers, entre la capçalera i el peu i per sobre del teclat. El que ajuda a omplir un camp i s'ha de veure alhora, com `PasswordRules`, va a `below`.
- `NoticeList`: avisos que no es poden passar per alt, tots en un sol requadre ambre, amb la informació a dins i una sola acció petita. No els apilis en targetes separades.
- `Calendar`: els dies triats són rodons i, entre el primer i l'últim, hi ha una sola franja clara per setmana. Si no hi caben, les rodones es fan més petites, també a `WeekStrip`: mai no s'aixafen. Porten `maxWidth` i `maxHeight` alhora perquè Android calcula l'alt abans de retallar l'ample.
- `RefugeCard`: amb `arrow` (`withArrow` a `RefugeListItem`), la fletxa és part del botó i tota la targeta obre el refugi. `right` és per a un altre botó.
- `RefugeListItem` (`features/shared`) és la targeta de refugi de les llistes (Mapa › llista, Desats, Perfil, Reformes): no en facis cap de pròpia. La cerca fa servir files més petites, a posta (decisió d'en Jordi, 29/12/2026). `withHeart` hi posa el cor i `onUnmark`, el botó rodó de visitat (`VisitedButton`), al mateix lloc. La targeta del mapa (`SelectionCard`) és una altra peça: porta el perill d'allaus i el botó per obrir la fitxa.
- `Photo` ensenya primer la miniatura i hi posa la completa a sobre quan cal (dues imatges: canviar la font d'una de sola parpelleja a Android); `onLoading` diu si encara se'n baixa alguna.
- Els avisos de baix entren i surten lliscant (`duration.snack`, `duration.snackOut`).
- Pestanyes i cerca canvien a l'instant: es toquen contínuament. El que es mou és la peça que marca l'opció (`SlidingPiece`): la vora de davant surt primer i la del darrere l'atrapa. Només fa servir `transform` amb l'`Animated` natiu de React Native, perquè no s'aturi mentre es pinta la pantalla nova.
- `TabBar`: la icona de la pestanya triada es pinta plena. La del mapa té un dibuix propi (`mapFilled`), amb els plecs separats, perquè no quedi una taca.
- `SwipePages` passa pàgines de costat: segueix el dit i compta l'embranzida. `SwipeTabs` hi suma els botons de dalt (`Segments`), i la peça que marca l'opció va amb el dit. És el component de totes les llistes amb pestanyes: no en facis cap de propi.
- `LetterScroller`: barra a la dreta d'una llista llarga. S'arrossega amunt i avall, la lletra on s'és va al costat del dit i el mòbil vibra a cada lletra.
- `ProgressBar`: barra d'un progrés de 0 a 1. Es mou amb `transform`.
- `AvatarStack`: cares solapades, amb un número si no hi caben totes.
- `colors.veil`: fons que deixa veure la pantalla de sota. `BlurredBehind`, a `RootNavigator`, la difumina en lloc d'enfosquir-la; abans d'Android 12 (`canBlur`) cal el vel. `colors.scrim` és per a text sobre una foto. Per a unes quantes línies al peu d'una foto, `PhotoCaption`: l'ombra creix amb el text i en garanteix el contrast fins i tot sobre una foto blanca.
- Les marques d'estat, les icones i les dels tipus són camins (`icons/`) que també fa servir el PDF.
- La icona `avalanche` és un dibuix propi, amb la muntanya, el rastre i el núvol de neu que fan servir els serveis europeus. No diu cap nivell: per al nivell, `DangerMark`.
- La icona `pdf` (full amb la cantonada doblegada i les lletres) és per a tot el que baixa un PDF fet per l'app; `download`, per als altres fitxers.
- Amb «reduir el moviment» activat, els desplaçaments es treuen i el loader fa un pols.

## Files que s'ordenen soles
`PackedRow` mesura cada targeta i les reparteix en el mínim de línies, amb el buit que sobri a l'última. L'ordre surt de l'amplada real: depèn de l'idioma, la mida de lletra i la pantalla. És per a poques opcions (fins a 12); amb més, es queda l'ordre original.

## Marge de baix
Els botons del peu fan servir `useScreenInsets().above(extra, mínim)`: suma el que ocupa la barra del telèfon i, si no n'hi ha, deixa només el mínim. No hi posis un marge fix. El que es desplaça s'atura a sobre de la barra de botons d'Android, perquè no s'hi vegi a través (`systemBar`); `Body` ja ho fa.

## Mides de pantalla
El contingut es queda en una columna de 600 px com a màxim. Per sota de 350 px (`breakpoints.compact`) les graelles perden una columna i les etiquetes s'encongeixen. Provat a 320, 360, 390 i 820 px d'ample, al navegador; **no** en un telèfon real.

## Interruptors i perill d'allaus
- `ChipBar`: filtres en una línia que no hi caben tots. Es desplaça sola fins al que es tria.
- `SegmentedControl` calcula una sola mida d'opció, i la fan servir tant els botons com la peça que es mou (`SlidingPiece`).
- Un formulari per passos: `Steps` a dalt i `useFormSteps` (`features/shared`), que fa que el botó d'enrere del telèfon torni un pas.
- `SwitchRow`: una cosa que s'encén i s'apaga a l'acte. Per triar entre opcions, `SegmentedControl`; per marcar dins d'un formulari, `CheckRow`.
- `DangerMark`: nivell de l'1 al 5 amb els colors oficials de l'escala europea (`colors.avalanche`), iguals de dia i de nit. Sempre amb el número.
