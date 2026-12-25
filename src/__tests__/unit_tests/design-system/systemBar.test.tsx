/** La barra de botons d'Android no tapa el final de cap pantalla. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { Body, Text, useScreenInsets } from '../../../design-system';

const SafeArea = require('react-native-safe-area-context');

// Com a `padding`: Android ignora els marges del contingut quan calcula fins on es desplaça
const room = async (props: Partial<React.ComponentProps<typeof Body>>) => {
  const view = await render(<Body {...props} testID="body"><Text>Última línia</Text></Body>);
  const style = StyleSheet.flatten(view.getByTestId('body').props.contentContainerStyle);
  expect(style.marginBottom).toBeUndefined();
  await view.unmount();
  return style.paddingBottom;
};

afterEach(() => jest.restoreAllMocks());

it.each([
  ['amb barra de tres botons', 48, 48, 38],
  ['amb gestos', 24, 24, 6],
  ['sense barra', 0, 0, 0],
])('%s, el contingut acaba per sobre', async (_name, bottom, plain, withTabs) => {
  jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 0, left: 0, right: 0, bottom });
  expect(await room({})).toBe(28 + plain);
  expect(await room({ padding: { paddingBottom: 24 } })).toBe(24 + plain);
  expect(await room({ tabBar: true })).toBe(102 + withTabs);
  expect(await room({ aboveFooter: true })).toBe(28);
});

it.each([
  ['la barra de tres botons d\'Android: se\'n separen', 48, 60, 56],
  ['els gestos d\'Android: no queden enlaire', 24, 28, 24],
  ['un iPhone: just per sobre de la ratlla', 34, 34, 34],
  ['cap marge del sistema: el del disseny', 0, 28, 18],
])('els botons de baix, amb %s', async (_name, bottom, button, tabs) => {
  jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 0, left: 0, right: 0, bottom });
  let insets: ReturnType<typeof useScreenInsets>;
  const Probe = () => { insets = useScreenInsets(); return null; };
  await render(<Probe />);
  expect(insets!).toMatchObject({ bottom: button, tabBarBottom: tabs });
});
