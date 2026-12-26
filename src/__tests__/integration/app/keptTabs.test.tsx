/** Les pestanyes no es desmunten mai: el mapa es carrega un sol cop. */
import React, { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@react-navigation/native', () => jest.requireActual('@react-navigation/native'));
import { NavigationContainer } from '@react-navigation/native';
import { createKeptTabs } from '../../../shell/navigation/createKeptTabs';

const mounted = jest.fn();
const page = (name: string) => function Page() {
  useEffect(() => { mounted(name); return () => { mounted(`fora ${name}`); }; }, []);
  return <Text>{`pàgina ${name}`}</Text>;
};
const Map = page('mapa');
const Saved = page('desats');
const Tab = createKeptTabs<{ Map: undefined; Saved: undefined }>();

it('en anar i tornar, el mapa és el mateix, i cada pestanya només es munta quan s\'obre', async () => {
  await render(
    <NavigationContainer>
      <Tab.Navigator id={undefined} tabBar={({ state, navigation }) => state.routes.map(({ name }) => <Pressable key={name} testID={`go-${name}`} onPress={() => navigation.navigate(name)} />)}>
        <Tab.Screen name="Map" component={Map} options={{ stays: true }} />
        <Tab.Screen name="Saved" component={Saved} />
      </Tab.Navigator>
    </NavigationContainer>,
  );
  expect(mounted.mock.calls).toEqual([['mapa']]);
  await fireEvent.press(screen.getByTestId('go-Saved'));
  // Hi segueix sent a sota, però el lector de pantalla ja no el troba
  expect([!!screen.queryByText('pàgina desats'), !!screen.queryByText('pàgina mapa')]).toEqual([true, false]);
  expect(screen.getByText('pàgina mapa', { includeHiddenElements: true })).toBeTruthy();
  await fireEvent.press(screen.getByTestId('go-Map'));
  expect(screen.getByText('pàgina mapa')).toBeTruthy();
  expect(mounted.mock.calls).toEqual([['mapa'], ['desats']]);
});
