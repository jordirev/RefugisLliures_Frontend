# Recepta — Afegir una pantalla nova

1. **Fitxer** a `src/features/<àrea>/screens/<Nom>Screen.tsx` amb `export function <Nom>Screen`, i exporta-la des de l'`index.ts` de l'àrea.
2. **Ruta**: nom i paràmetres a `RootStackParamList` (`src/shell/navigation/types.ts`), adreça a `linking.ts` (si necessita un paràmetre que no és a la ruta, també a `REQUIRED`) i `<Stack.Screen>` a `RootNavigator.tsx`.
3. **Esquelet**: `<Screen>` + `<Header>` + `<Body>` i, si hi ha una acció, `<Footer>`. Tot surt de `src/design-system`; no escriguis cap color, mida de lletra ni ombra. Si falta un component que farà servir més d'una pantalla, crea'l allà.
4. **Dades**: un hook de `src/hooks/`. Si la pantalla n'ajunta uns quants, fes una façana a l'àrea (`useRefugeSheet.ts`). Un endpoint nou passa pel contracte de `src/repositories/types.ts` i té dues implementacions, `http/` i `mock/`.
5. **Confirmar**: `SubmitButton`, que bloqueja la pantalla fins que contesta el servidor ([DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md#confirmar-contra-el-servidor)).
6. **Textos**: `t()` amb la clau a les **cinc** locales.
7. **Sense cobertura ni sessió**: amb `isOfflineMode` no hi ha `firebaseUser` ni `backendUser`.
8. **Navegació**: `useAppNavigation()`; per tornar a una pantalla que ja és a la pila, `popTo`.
9. **Tests**: afegeix-la a la llista de `src/__tests__/integration/app/screens.test.tsx` i, si fa alguna cosa pròpia, a `behaviour.test.tsx`.
