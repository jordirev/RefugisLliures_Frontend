/** El que s'obre al final d'una pantalla es veu sencer, i no sota la barra del sistema. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DisclosureRow, Text, duration } from '../../../design-system';
import { RevealProvider, useRevealing } from '../../../design-system/components/reveal';

// La part que es desplaça va de 100 a 700
const move = async (end: number, scrolled: number, rowTop: number, rowHeight: number) => {
  const scrollTo = jest.fn();
  let page: ReturnType<typeof useRevealing>;
  const Probe = () => { page = useRevealing(end); return null; };
  await render(<Probe />);
  page!.scroll.current = { scrollTo, measureInWindow: (done: any) => done(0, 100, 390, 600) } as any;
  page!.track({ nativeEvent: { contentOffset: { y: scrolled } } } as any);
  page!.reveal({ measureInWindow: (done: any) => done(16, rowTop, 358, rowHeight) } as any);
  return scrollTo.mock.calls.map(([to]) => to.y);
};

it.each([
  ['ja es veu sencer: no es mou', 0, 50, 300, 200, []],
  ['surt per baix: puja el que falta', 0, 50, 650, 200, [212]],
  ['amb la barra de botons, puja també la barra', 48, 50, 650, 200, [260]],
  ['és més llarg que la pantalla: el títol es queda a dalt', 48, 50, 400, 2000, [338]],
])('%s', async (_name, end, scrolled, rowTop, rowHeight, expected) => {
  expect(await move(end, scrolled, rowTop, rowHeight)).toEqual(expected);
});

it('només ho demana en obrir-se, un cop desplegat', async () => {
  jest.useFakeTimers();
  const reveal = jest.fn();
  await render(<RevealProvider value={reveal}><DisclosureRow testID="d" title="Seguretat"><Text>Com protegim les dades</Text></DisclosureRow></RevealProvider>);
  const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
  const tap = () => act(async () => { fireEvent.press(screen.getByTestId('d')); });
  await wait(1000);
  expect(reveal).not.toHaveBeenCalled();
  await tap();
  await wait(duration.foldAway + 20);
  expect(reveal).toHaveBeenCalledTimes(1);
  await tap();
  await wait(1000);
  expect(reveal).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
