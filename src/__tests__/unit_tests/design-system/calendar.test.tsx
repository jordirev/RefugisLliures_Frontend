/** La franja que uneix la primera data triada i l'última: una de sola per setmana, i les puntes a mig dia. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { Calendar } from '../../../design-system';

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
