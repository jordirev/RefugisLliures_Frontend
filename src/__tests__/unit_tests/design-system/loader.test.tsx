/** El loader només surt si l'espera s'allarga, però el botó es bloqueja a l'instant. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Button, duration } from '../../../design-system';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const loader = () => screen.queryByTestId('b-spinner');

it('una resposta ràpida no l\'ensenya', async () => {
  const view = await render(<Button testID="b" label="Desar" busy />);
  await wait(duration.spinnerDelay - 50);
  expect(loader()).toBeNull();
  await view.rerender(<Button testID="b" label="Desar" />);
  await wait(1000);
  expect(loader()).toBeNull();
});

it('una de lenta sí, i se\'n va de seguida que contesta', async () => {
  const view = await render(<Button testID="b" label="Desar" busy />);
  await wait(duration.spinnerDelay + 50);
  expect(loader()).toBeTruthy();
  await view.rerender(<Button testID="b" label="Desar" />);
  expect(loader()).toBeNull();
});

it('abans que surti, el botó ja no es pot tornar a prémer', async () => {
  const onPress = jest.fn();
  await render(<Button testID="b" label="Desar" busy onPress={onPress} />);
  await fireEvent.press(screen.getByTestId('b'));
  expect(onPress).not.toHaveBeenCalled();
});
