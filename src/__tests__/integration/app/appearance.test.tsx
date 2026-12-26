/** Clar o fosc: com el mòbil o sempre el mateix. */
import React from 'react';
import { Appearance, Text, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';

let mockSystem: 'light' | 'dark' | null = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockSystem }));
import { AppearanceProvider, useAppearance, type AppearanceChoice } from '../../../contexts/AppearanceContext';
import { useColors, useScheme } from '../../../design-system';

const KEY = '@refugis_app_appearance';
let choose: (choice: AppearanceChoice) => void;
function Probe() {
  ({ choose } = useAppearance());
  return <><Text testID="scheme">{`${useScheme()} ${useColors().text}`}</Text><TextInput testID="draft" /></>;
}
const app = <AppearanceProvider><Probe /></AppearanceProvider>;
const scheme = () => String(screen.getByTestId('scheme').props.children).split(' ')[0];
const applied = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);

beforeEach(async () => { mockSystem = 'light'; applied.mockClear(); await AsyncStorage.clear(); });

it('segueix el mòbil, també si canvia amb l\'app oberta, i no perd el que s\'escrivia', async () => {
  const { rerender } = await render(app);
  await screen.findByTestId('scheme');
  const field = screen.getByTestId('draft');
  expect(scheme()).toBe('light');
  mockSystem = 'dark';
  await rerender(<AppearanceProvider><Probe /></AppearanceProvider>);
  expect(scheme()).toBe('dark');
  expect(screen.getByTestId('draft')).toBe(field);
  // Si no s'ha triat res, el sistema no es toca
  expect(applied).not.toHaveBeenCalled();
});

it('la tria mana sobre el mòbil i es recorda en tornar a obrir', async () => {
  const { unmount } = await render(app);
  await screen.findByTestId('scheme');
  await act(async () => choose('dark'));
  expect([scheme(), applied.mock.lastCall]).toEqual(['dark', ['dark']]);
  await unmount();
  await render(app);
  await screen.findByTestId('scheme');
  expect(scheme()).toBe('dark');
  await act(async () => choose('auto'));
  expect([scheme(), applied.mock.lastCall, await AsyncStorage.getItem(KEY)]).toEqual(['light', ['auto'], 'auto']);
});

it('un valor desat que no s\'entén és com no tenir-ne', async () => {
  await AsyncStorage.setItem(KEY, 'lila');
  mockSystem = null;
  await render(app);
  await screen.findByTestId('scheme');
  expect(scheme()).toBe('light');
});
