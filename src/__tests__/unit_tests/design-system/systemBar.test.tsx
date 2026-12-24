/** La barra de botons d'Android no tapa el final de cap pantalla. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { Body, Text } from '../../../design-system';

const SafeArea = require('react-native-safe-area-context');

const room = async (props: Partial<React.ComponentProps<typeof Body>>) => {
  const view = await render(<Body {...props} testID="body"><Text>Última línia</Text></Body>);
  const end = StyleSheet.flatten(view.getByTestId('body').props.contentContainerStyle).marginBottom;
  await view.unmount();
  return end;
};

afterEach(() => jest.restoreAllMocks());

it.each([
  ['amb barra de tres botons', 48, 48, 38],
  ['sense barra', 0, 0, 0],
])('%s, el contingut acaba per sobre', async (_name, bottom, plain, withTabs) => {
  jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 0, left: 0, right: 0, bottom });
  expect(await room({})).toBe(plain);
  expect(await room({ tabBar: true })).toBe(withTabs);
  expect(await room({ aboveFooter: true })).toBe(0);
});
