import React from 'react';
import { ScrollView } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ChipBar } from '../../../design-system/components/ChipBar';

const OPTIONS = ['tot', 'mig', 'final'].map((value) => ({ value, label: value }));
const at = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 44 } } });

// La barra fa 300 i les tres opcions, 500
const draw = async (value: string) => {
  const scrollTo = jest.spyOn(ScrollView.prototype as any, 'scrollTo').mockImplementation(() => undefined);
  const bar = (current: string) => <ChipBar testID="f" options={OPTIONS} value={current} onChange={jest.fn()} />;
  const { rerender } = await render(bar(value));
  await act(async () => {
    fireEvent(screen.getByTestId('f'), 'layout', at(0, 300));
    fireEvent(screen.getByTestId('f'), 'contentSizeChange', 500, 50);
    [at(16, 150), at(174, 150), at(332, 152)].forEach((place, index) => fireEvent(screen.getByTestId(`f-${OPTIONS[index].value}`).parent!, 'layout', place));
  });
  scrollTo.mockClear();
  return { scrollTo, choose: (next: string) => rerender(bar(next)) };
};

describe('Barra de filtres', () => {
  afterEach(() => jest.restoreAllMocks());
  it.each([['tot', 'mig', 99], ['tot', 'final', 200], ['final', 'tot', 0]])('de «%s» a «%s», es desplaça fins a %i i mai més enllà dels extrems', async (from, to, x) => {
    const { scrollTo, choose } = await draw(from);
    await choose(to);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ x }));
  });
});
