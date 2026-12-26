/** Quines pantalles hi ha segons la sessió, i la barra de pestanyes. */
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

let mockSession: any;
let mockTabState: any;
const mockTabs = { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() };
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockSession }));
jest.mock('../../../features/profile', () => ({ ...jest.requireActual('../../../features/profile'), useProfileAlerts: () => ({ hasAlerts: true }) }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  DefaultTheme: { colors: {}, fonts: {} },
  useNavigationContainerRef: () => ({ getRootState: () => ({ routes: [{ name: 'Tabs' }] }) }),
  NavigationContainer: ({ children, onReady }: any) => { jest.requireActual('react').useEffect(() => onReady(), []); return children; },
}));
jest.mock('@react-navigation/native-stack', () => {
  const { Text } = jest.requireActual('react-native');
  return { createNativeStackNavigator: () => ({ Navigator: ({ children }: any) => children, Group: ({ children }: any) => children, Screen: ({ name }: any) => <Text>{name}</Text> }) };
});
jest.mock('../../../shell/navigation/createKeptTabs', () => ({ createKeptTabs: () => ({ Navigator: ({ tabBar }: any) => tabBar({ state: mockTabState, navigation: mockTabs }), Screen: () => null }) }));

import { RootNavigator } from '../../../shell/navigation/RootNavigator';
import { TabsNavigator } from '../../../shell/navigation/TabsNavigator';

const signedIn = { isLoading: false, isOfflineMode: false, isAuthenticated: true, backendUser: { age_confirmed: true } };
const names = async (session: object) => {
  mockSession = { ...signedIn, ...session };
  await render(<QueryClientProvider client={new QueryClient()}><RootNavigator /></QueryClientProvider>);
  return ['Login', 'AgeGate', 'Tabs', 'Terms'].filter((name) => screen.queryByText(name));
};

it.each([
  ['sense sessió només hi ha l\'entrada', { isAuthenticated: false }, ['Login', 'Terms']],
  ['sense l\'edat confirmada no es pot passar', { backendUser: { age_confirmed: false } }, ['AgeGate', 'Terms']],
  ['amb sessió hi ha l\'app', {}, ['Tabs', 'Terms']],
  ['sense connexió s\'entra igualment', { isAuthenticated: false, isOfflineMode: true }, ['Tabs', 'Terms']],
  ['mentre no se sap, res', { isLoading: true }, []],
])('%s', async (_title, session, expected) => expect(await names(session)).toEqual(expected));

it('la barra canvia de pestanya, si ningú no ho atura', async () => {
  mockTabState = { index: 0, routes: ['Map', 'Saved', 'Renovations', 'Profile'].map((name) => ({ key: name, name, params: undefined })) };
  await render(<TabsNavigator />);
  expect(screen.getByTestId('tab-Map').props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByTestId('tab-Saved'));
  expect(mockTabs.navigate).toHaveBeenCalledWith('Saved', undefined);
  mockTabs.navigate.mockClear();
  mockTabs.emit.mockReturnValueOnce({ defaultPrevented: true });
  await fireEvent.press(screen.getByTestId('tab-Profile'));
  expect(mockTabs.navigate).not.toHaveBeenCalled();
});
