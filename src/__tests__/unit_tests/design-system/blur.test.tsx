import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { BlurredBehind, canBlur } from '../../../design-system';

const real = { OS: Platform.OS, Version: Platform.Version };
const on = (OS: string, Version: number) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => OS });
  Object.defineProperty(Platform, 'Version', { configurable: true, get: () => Version });
};
afterEach(() => on(real.OS, real.Version as number));
const filterOf = () => StyleSheet.flatten(screen.getByTestId('behind').props.style).filter;

it.each([['android', 30, false], ['android', 31, true], ['web', 0, true], ['ios', 26, false]])('%s %s pot difuminar: %s', (os, version, expected) => {
  on(os, version);
  expect(canBlur()).toBe(expected);
});

it('només difumina quan toca, sense tornar a muntar la pantalla', async () => {
  on('android', 34);
  const mounted = jest.fn();
  const Child = () => { React.useEffect(() => { mounted(); }, []); return <Text>dins</Text>; };
  const { rerender } = await render(<BlurredBehind active={false} testID="behind"><Child /></BlurredBehind>);
  expect(filterOf()).toBeUndefined();
  await rerender(<BlurredBehind active testID="behind"><Child /></BlurredBehind>);
  expect(filterOf()).toMatch(/^blur/);
  expect(mounted).toHaveBeenCalledTimes(1);
});

it('un Android que no sap difuminar no ho intenta', async () => {
  on('android', 30);
  await render(<BlurredBehind active testID="behind"><Text>dins</Text></BlurredBehind>);
  expect(filterOf()).toBeUndefined();
});
