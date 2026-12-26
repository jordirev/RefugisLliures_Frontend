# Tests d'integració

```
src/__tests__/integration/
├── app/        pantalles de debò amb els repositoris de prova (testHelpers/renderScreen.tsx)
│   ├── screens.test.tsx     obre totes les pantalles; falla si falta un text
│   └── behaviour.test.tsx   què passa quan es toca: confirmar, desfer, errors, sense cobertura
├── services/   serveis i hooks contra un backend simulat amb MSW
└── setup/      handlers i servidor de MSW
```

```bash
pnpm jest src/__tests__/integration
```

## Afegir-ne un
- **Pantalla nova**: afegeix-la a la llista de `app/screens.test.tsx`. Si fa alguna cosa pròpia, un cas a `app/behaviour.test.tsx`.
- **Endpoint nou**: handler a `setup/mswHandlers.ts` i test a `services/`.
- Importa `testHelpers/renderScreen` **abans** que cap pantalla: és qui substitueix els repositoris i els textos.

## Troubleshooting

### Tests que fallen amb timeout
- Assegura't d'usar `await waitFor()` per operacions asíncrones
- Verifica que els mocks estan configurats correctament

### Mocks no funcionen
- Revisa que `jest.mock()` està abans de les imports
- Verifica que el path del mock és correcte

### MSW no intercepta requests
- Assegura't que `setupMSW()` està cridat al principi del fitxer de test
- Verifica que les URLs dels handlers coincideixin amb les del codi

### Context providers no disponibles
- Usa `renderWithProviders()` en lloc de `render()`
- Proporciona `mockAuthValue` si necessites dades d'autenticació

## Notes Addicionals

- Els tests d'integració són més lents que els unitaris però proporcionen més confiança
- MSW permet testejar el flux complet sense necessitat d'un backend real
- Els mocks de Firebase permeten testejar autenticació sense configuració complexa
- Sempre netejar els mocks després de cada test per evitar interferències

## Recursos

- [React Native Testing Library](https://callstack.github.io/react-native-testing-library/)
- [MSW Documentation](https://mswjs.io/)
- [Jest Documentation](https://jestjs.io/)
