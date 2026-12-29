import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Calendar, DayMark } from '../../../design-system';

const DAY = 100 / 7;
const bands = async (selected: string[], month: string) => {
  await render(<Calendar selected={selected} onSelect={jest.fn()} initialMonth={month} />);
  return screen.queryAllByTestId('calendar-band').map((band) => {
    const { left, right } = StyleSheet.flatten(band.props.style);
    return [left, right].map((edge) => Math.round((parseFloat(edge) / DAY) * 2) / 2);
  });
};

it('un sol dia no en té', async () => expect(await bands(['2027-03-10'], '2027-03')).toEqual([]));
it('dins d\'una setmana, va de mig dia a mig dia', async () => expect(await bands(['2027-03-09', '2027-03-12'], '2027-03')).toEqual([[1.5, 2.5]]));
it('si passa de setmana, segueix fins a la vora i torna a començar', async () => expect(await bands(['2027-03-12', '2027-03-23'], '2027-03')).toEqual([[4.5, 0], [0, 0], [0, 5.5]]));
it('un dia triat sol a la seva setmana ja és la rodona: no en surt cap tros', async () => expect(await bands(['2027-03-14', '2027-03-16'], '2027-03')).toEqual([[0, 5.5]]));
it('en un altre mes només hi ha la part que hi cau', async () => expect(await bands(['2027-03-30', '2027-04-02'], '2027-04')).toEqual([[3, 2.5]]));

describe('en una pantalla estreta', () => {
  it('la rodona del dia s\'encongeix sencera, sense aixafar-se', async () => {
    await render(<DayMark day={5} />);
    let node = screen.getByText('5').parent!;
    while (!StyleSheet.flatten(node.props.style)?.borderRadius) node = node.parent!;
    const { width, height, aspectRatio, maxWidth, maxHeight } = StyleSheet.flatten(node.props.style);
    expect({ width, height, aspectRatio }).toEqual({ width: '100%', height: undefined, aspectRatio: 1 });
    expect(maxHeight).toBe(maxWidth);
  });

  it.each([[210, 30], [364, 40]])('amb setmanes de %i, la franja fa %i d\'alt, com els dies', async (width, height) => {
    await render(<Calendar selected={['2027-03-09', '2027-03-12']} onSelect={jest.fn()} initialMonth="2027-03" />);
    await fireEvent(screen.getByTestId('calendar-weeks'), 'layout', { nativeEvent: { layout: { width, height: 300, x: 0, y: 0 } } });
    expect(StyleSheet.flatten(screen.getByTestId('calendar-band').props.style).height).toBe(height);
  });
});
