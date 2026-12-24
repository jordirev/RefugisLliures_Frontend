/** Gestos: ampliar una foto i arrossegar els límits d'un filtre. Es criden com ho fa la llibreria. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

type Handlers = Record<string, (...args: any[]) => void>;
const mockGestures: Record<string, Handlers[]> = {};
jest.mock('react-native-gesture-handler', () => {
  const build = (kind: string) => () => {
    const handlers: Handlers = {};
    const gesture: any = new Proxy({}, { get: (_target, key: string) => (value: any) => { if (typeof value === 'function') handlers[key] = value; return gesture; } });
    (mockGestures[kind] ??= []).push(handlers);
    return gesture;
  };
  return { __esModule: true, GestureDetector: ({ children }: any) => children, Gesture: { Pan: build('pan'), Pinch: build('pinch'), Tap: build('tap'), Race: () => ({}), Simultaneous: () => ({}) } };
});
const mockValues: any[] = [];
jest.mock('react-native-reanimated', () => {
  const { useState } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const chain = (): any => new Proxy(function chained() { /* només encadena */ }, { get: (_target, key) => (key === 'then' || typeof key === 'symbol' ? undefined : () => chain()) });
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (Component: unknown) => Component },
    Easing: { bezier: () => undefined, inOut: () => undefined, out: () => undefined }, ReduceMotion: {}, cubicBezier: () => undefined,
    FadeIn: chain(), FadeOut: chain(), LinearTransition: chain(),
    useReducedMotion: () => false,
    useAnimatedStyle: (style: () => object) => style(),
    withTiming: (value: number) => value,
    useSharedValue: (initial: unknown) => useState(() => { const box = { value: initial, get: () => box.value, set: (next: unknown) => { box.value = next; } }; mockValues.push(box); return box; })[0],
  };
});
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));

import { ZoomablePhoto } from '../../../features/refuge/components/ZoomablePhoto';
import { RangeSlider } from '../../../design-system/components/RangeSlider';

beforeEach(() => { for (const key of Object.keys(mockGestures)) delete mockGestures[key]; mockValues.length = 0; });
const last = (kind: string, back = 1) => mockGestures[kind].at(-back)!;

describe('Ampliar una foto', () => {
  const photo = (active: boolean, onZoom: jest.Mock) => <ZoomablePhoto source={{ uri: 'x' }} width={300} height={600} label="Foto" active={active} onZoom={onZoom} />;
  const mount = async () => {
    const onZoom = jest.fn();
    const view = await render(photo(true, onZoom));
    const [scale, , x, y] = mockValues;
    return { onZoom, scale, x, y, view };
  };

  it('dos tocs l\'amplien i dos més la tornen a lloc', async () => {
    const { onZoom, scale, x } = await mount();
    last('tap').onEnd();
    expect([scale.get(), onZoom.mock.lastCall]).toEqual([2.5, [true]]);
    x.set(50);
    last('tap').onEnd();
    expect([scale.get(), x.get(), onZoom.mock.lastCall]).toEqual([1, 0, [false]]);
  });

  it('amb dos dits no passa de quatre vegades ni es queda més petita que la pantalla', async () => {
    const { scale } = await mount();
    last('pinch').onStart();
    last('pinch').onUpdate({ scale: 9 });
    expect(scale.get()).toBe(4);
    last('pinch').onUpdate({ scale: 0.1 });
    last('pinch').onEnd();
    expect(scale.get()).toBe(1);
  });

  it('només es mou si està ampliada, i no se\'n pot sortir', async () => {
    const { scale, x, y } = await mount();
    const state = { activate: jest.fn(), fail: jest.fn() };
    last('pan').onTouchesMove({}, state);
    expect(state.fail).toHaveBeenCalled();
    scale.set(2);
    last('pan').onTouchesMove({}, state);
    expect(state.activate).toHaveBeenCalled();
    last('pan').onStart();
    last('pan').onUpdate({ translationX: 900, translationY: -900 });
    last('pan').onEnd();
    expect([x.get(), y.get()]).toEqual([150, -300]);
  });

  it('en passar a una altra foto torna a la mida normal', async () => {
    const { onZoom, scale, view } = await mount();
    last('tap').onEnd();
    await view.rerender(photo(false, onZoom));
    expect(scale.get()).toBe(1);
  });
});

it('els límits d\'un filtre no es poden creuar i només avisen quan canvia el pas', async () => {
  const onChange = jest.fn();
  await render(<RangeSlider label="Altitud" summary="" min={0} max={3000} step={100} value={[1000, 2000]} minLabel="0" maxLabel="3000" fromLabel="Des de" toLabel="Fins a" onChange={onChange} />);
  let area: any = screen.getByLabelText('Des de').parent;
  while (area && !area.props.onLayout) area = area.parent;
  await act(async () => { fireEvent(area, 'layout', { nativeEvent: { layout: { width: 300 } } }); });
  const from = last('pan', 2);
  from.onStart();
  from.onUpdate({ translationX: 1 });
  expect(onChange).not.toHaveBeenCalled();
  from.onUpdate({ translationX: 50 });
  expect(onChange).toHaveBeenLastCalledWith([1500, 2000]);
  from.onUpdate({ translationX: 290 });
  expect(onChange).toHaveBeenLastCalledWith([1900, 2000]);
  from.onFinalize();
});
