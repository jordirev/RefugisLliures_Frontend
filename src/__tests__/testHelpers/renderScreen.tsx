/**
 * Pinta una pantalla amb la sessió, les memòries i els repositoris de prova de debò.
 * Només es simula la navegació. S'ha d'importar abans que cap pantalla.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { act, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const mockNavigation = {
  navigate: jest.fn(), preload: jest.fn(), popTo: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(), reset: jest.fn(), setParams: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn(),
  addListener: jest.fn(() => jest.fn()), canGoBack: jest.fn(() => true), isFocused: jest.fn(() => true), getState: jest.fn(() => ({ routes: [{ name: 'Tabs' }, { name: 'X' }], index: 1 })), getParent: jest.fn(),
};
let mockParams: Record<string, unknown> | undefined;
export const mockPreventRemove = jest.fn();

jest.mock('../../repositories', () => {
  process.env.EXPO_PUBLIC_USE_MOCKS = '1';
  return jest.requireActual('../../repositories');
});
jest.mock('react-i18next', () => jest.requireActual('./realCatalan'));
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useNavigation: () => mockNavigation,
    useRoute: () => ({ key: 'k', name: 'Pantalla', params: mockParams }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useIsFocused: () => true,
    useScrollToTop: () => undefined,
    usePreventRemove: (...args: unknown[]) => mockPreventRemove(...args),
  };
});

import { AppearanceProvider } from '../../contexts/AppearanceContext';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { SnackbarHost, SnackbarProvider } from '../../design-system';
import { ExplorerProvider } from '../../features/map';
import { mockControl } from '../../repositories/mock';

mockControl.latency = 0;
export { mockControl };

/** Com el navegador de debò: cap pantalla es pinta fins que se sap si hi ha sessió. */
function WhenReady({ children }: { children: React.ReactNode }) {
  return useAuth().isLoading ? null : <>{children}</>;
}

export async function renderScreen(Screen: React.ComponentType, params?: Record<string, unknown>) {
  mockParams = params;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
  return render(
    <AppearanceProvider><QueryClientProvider client={client}>
      <AuthProvider>
        <SnackbarProvider>
          <ExplorerProvider>
            <WhenReady><Screen /></WhenReady>
            <SnackbarHost bottom={0} />
          </ExplorerProvider>
        </SnackbarProvider>
      </AuthProvider>
    </QueryClientProvider></AppearanceProvider>,
  );
}

/** Per al que passa al cap d'una estona, sense còpia del perfil al telèfon. Torna com fer avançar el rellotge; després cal `jest.useRealTimers()`. */
export async function renderWithClock(Screen: React.ComponentType, testID: string, params?: Record<string, unknown>) {
  await AsyncStorage.clear();
  // Un test anterior pot haver deixat el telèfon sense connexió
  jest.mocked(NetInfo.addEventListener).mockImplementation(() => () => undefined);
  jest.useFakeTimers();
  const { queryByTestId } = await renderScreen(Screen, params);
  const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
  for (let turn = 0; turn < 100 && !queryByTestId(testID); turn += 1) await wait(100);
  return wait;
}
