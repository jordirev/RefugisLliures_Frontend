import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PlacesStepper } from '../../../features/proposals/components/PlacesStepper';

let latest: string;
function Form({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  latest = value;
  return <PlacesStepper value={value} onChange={setValue} />;
}
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));

it('distingeix no saber-ho de no tenir-ne cap', async () => {
  await render(<Form initial="" />);
  expect(screen.getByTestId('stepper-value')).toHaveTextContent('–');
  expect(screen.getByTestId('stepper-minus')).toBeDisabled();
  await tap('stepper-plus');
  expect(latest).toBe('0');
  await tap('stepper-plus');
  expect(latest).toBe('1');
  await tap('stepper-minus');
  await tap('stepper-minus');
  expect(latest).toBe('');
});

it('mantenint-lo premut avança sol, i para en deixar-lo anar', async () => {
  jest.useFakeTimers();
  await render(<Form initial="5" />);
  await fireEvent(screen.getByTestId('stepper-plus'), 'longPress');
  for (let step = 0; step < 4; step += 1) await act(async () => { jest.advanceTimersByTime(110); });
  expect(latest).toBe('9');
  await fireEvent(screen.getByTestId('stepper-plus'), 'pressOut', {});
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(latest).toBe('9');
  jest.useRealTimers();
});
