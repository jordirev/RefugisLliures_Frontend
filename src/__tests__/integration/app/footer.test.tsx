import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderScreen } from '../../testHelpers/renderScreen';
import { RefugeScreen } from '../../../features/refuge';
import { Body, Footer, FooterArea, Screen, Text } from '../../../design-system';

const room = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.contentContainerStyle).paddingBottom;
const measure = (testID: string, height: number) => act(async () => { fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { height } } }); });
let change: (footer: React.ReactNode) => void;
const show = async (first: React.ReactNode) => {
  await renderScreen(function Page() {
    const [footer, setFooter] = useState(first);
    change = setFooter;
    return <Screen><Body testID="body"><Text>Última línia</Text></Body>{footer}</Screen>;
  });
  await waitFor(() => expect(screen.getByTestId('body')).toBeTruthy());
};
const swap = (footer: React.ReactNode) => act(async () => change(footer));

it('el contingut passa per sota del peu i acaba just a sobre, sigui com sigui d\'alt', async () => {
  await show(<Footer><Text>Desa</Text></Footer>);
  expect(StyleSheet.flatten(screen.getByTestId('footer').props.style)).toMatchObject({ position: 'absolute', bottom: 0 });
  await measure('footer', 92);
  expect(room('body')).toBe(28 + 92);
  await measure('footer', 210);
  expect(room('body')).toBe(28 + 210);
});

it('si el peu desapareix, el contingut torna a acabar a baix', async () => {
  await show(<Footer><Text>Desa</Text></Footer>);
  await measure('footer', 92);
  await swap(null);
  expect(room('body')).toBe(28);
});

it('cada pàgina només deixa lloc per al seu peu', async () => {
  await show(<FooterArea><Body testID="inner"><Text>Foto</Text></Body><Footer testID="inner-footer"><Text>Afegeix</Text></Footer></FooterArea>);
  await measure('inner-footer', 92);
  expect([room('inner'), room('body')]).toEqual([28 + 92, 28]);
});

it('un text al peu té un fons sòlid al darrere; amb botons sols, només ho és sota els botons', async () => {
  const solid = () => StyleSheet.flatten(screen.getByTestId('footer-solid').props.style);
  await show(<Footer><Text>Desa</Text></Footer>);
  expect(solid()).toMatchObject({ bottom: 0, height: 20 });
  expect(solid().top).toBeUndefined();
  await swap(<Footer note="No es pot desfer"><Text>Desa</Text></Footer>);
  expect(solid()).toMatchObject({ bottom: 0, top: 8 });
  await swap(<Footer note={<Text>Accepto les condicions</Text>}><Text>Desa</Text></Footer>);
  expect(solid()).toMatchObject({ bottom: 0, top: 8 });
  expect(screen.getByText('Accepto les condicions')).toBeTruthy();
});

it.each([['info', 'refuge-info'], ['experiences', 'experience-list'], ['doubts', 'doubt-list']])('a la fitxa, «%s» també passa per sota del seu peu', async (section, list) => {
  await renderScreen(RefugeScreen, { id: 'armena', section });
  await waitFor(() => expect(screen.getByTestId(list)).toBeTruthy());
  const before = room(list) ?? 0;
  const footers = screen.getAllByTestId('footer', { includeHiddenElements: true });
  for (const footer of footers) await act(async () => { fireEvent(footer, 'layout', { nativeEvent: { layout: { height: 92 } } }); });
  expect(room(list)).toBe(before + 92);
});
