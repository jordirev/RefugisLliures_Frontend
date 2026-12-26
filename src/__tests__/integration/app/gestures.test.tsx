/** Gestos: ampliar una foto i arrossegar els límits d'un filtre. Es criden com ho fa la llibreria. */
import React from 'react';
import { Text } from 'react-native';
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
const mockReactions: (() => void)[] = [];
const frame = () => mockReactions.at(-1)!();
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
    // En el mòbil es mira a cada fotograma
    useAnimatedReaction: (prepare: () => unknown, react: (value: unknown) => void) => { mockReactions.push(() => react(prepare())); },
    withTiming: (value: number) => value,
    withSpring: (value: number) => value,
    useSharedValue: (initial: unknown) => useState(() => { const box = { value: initial, get: () => box.value, set: (next: unknown) => { box.value = next; } }; mockValues.push(box); return box; })[0],
  };
});
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));

import { ZoomablePhoto } from '../../../features/shared/ZoomablePhoto';
import { impactAsync } from 'expo-haptics';
import { LetterScroller } from '../../../design-system/components/LetterScroller';
import { RangeSlider } from '../../../design-system/components/RangeSlider';
import { SwipePages } from '../../../design-system/components/SwipePages';
import { SwipeTabs } from '../../../design-system/components/SwipeTabs';
import { follow } from '../../../design-system/components/pageFollow';

beforeEach(() => { for (const key of Object.keys(mockGestures)) delete mockGestures[key]; mockValues.length = 0; mockReactions.length = 0; });
const last = (kind: string, back = 1) => mockGestures[kind].at(-back)!;

describe('Passar de llista lliscant', () => {
  const pages = (index: number, onChange: jest.Mock) => <SwipePages index={index} onChange={onChange} testID="pages"><Text>Preferits</Text><Text>Visitats</Text></SwipePages>;
  const swipe = async (index: number, translationX: number, velocityX = 0) => {
    const onChange = jest.fn();
    await render(pages(index, onChange));
    await fireEvent(screen.getByTestId('pages'), 'layout', { nativeEvent: { layout: { width: 400 } } });
    last('pan').onStart();
    last('pan').onUpdate({ translationX });
    frame();
    expect(onChange).not.toHaveBeenCalled(); // amb el dit posat, React no pinta res
    last('pan').onEnd({ translationX, velocityX });
    last('pan').onFinalize();
    frame();
    frame();
    return onChange.mock.calls;
  };

  it.each([
    ['a l\'esquerra porta a la segona', 0, -220, 0, [[1]]],
    ['a la dreta torna a la primera', 1, 220, 0, [[0]]],
    ['curt però ràpid també val', 0, -50, -900, [[1]]],
    ['curt i lent es queda on era', 0, -60, 0, []],
    ['més enllà de la primera no hi ha res', 0, 300, 500, []],
    ['més enllà de l\'última tampoc', 1, -300, -500, []],
  ])('%s', async (_title, index, distance, speed, expected) => expect(await swipe(index, distance, speed)).toEqual(expected));

  it('si el sistema talla el gest, torna a la pàgina on era', async () => {
    const onChange = jest.fn();
    await render(pages(0, onChange));
    last('pan').onStart();
    last('pan').onUpdate({ translationX: -300 });
    last('pan').onFinalize();
    frame();
    expect([mockValues[0].get(), onChange.mock.calls]).toEqual([0, []]);
  });

  it('les pastilles de dalt van amb el dit: a mig camí, la peça també hi és', async () => {
    await render(<SwipeTabs testID="llista" value="a" onChange={jest.fn()} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}><Text>Preferits</Text><Text>Visitats</Text></SwipeTabs>);
    await fireEvent(screen.getByTestId('llista-pages'), 'layout', { nativeEvent: { layout: { width: 400 } } });
    last('pan').onStart();
    last('pan').onUpdate({ translationX: -200 });
    const [position] = mockValues;
    expect(position.get()).toBe(0.5);
    // S'allarga a mig camí i arriba amb la mida de sempre
    expect([follow(0, 1), follow(0.5, 1).center, follow(1, 1)]).toEqual([{ center: 0, stretch: 1 }, 0.5, { center: 1, stretch: 1 }]);
    expect(follow(0.5, 1).stretch).toBeCloseTo(1.3);
  });

  it('la llista que no es veu no la llegeix el lector de pantalla', async () => {
    await render(pages(0, jest.fn()));
    expect([!!screen.queryByText('Preferits'), !!screen.queryByText('Visitats')]).toEqual([true, false]);
  });
});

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

describe('Barra de lletres', () => {
  it('la lletra surt en agafar-la, canvia amb el dit, vibra un cop a cada lletra i desapareix en deixar-la anar', async () => {
    (impactAsync as jest.Mock).mockClear();
    const progress: any = { value: 0 };
    const calls = { onGrab: jest.fn(), onDrag: jest.fn(), onRelease: jest.fn() };
    await render(<LetterScroller testID="barra" progress={progress} letterAt={(at) => 'ABC'[Math.min(2, Math.floor(at * 3))]} {...calls} />);
    await fireEvent(screen.getByTestId('barra').parent!.parent!, 'layout', { nativeEvent: { layout: { height: 364 } } });
    expect(screen.queryByTestId('barra-bubble')).toBeNull();

    await act(async () => last('pan').onBegin({}));
    expect(screen.getByTestId('barra-bubble')).toHaveTextContent('A');
    expect(impactAsync).not.toHaveBeenCalled();

    // 300 punts de recorregut: 120 és el 40 %, i 130 encara és a la mateixa lletra
    await act(async () => last('pan').onUpdate({ translationY: 120 }));
    await act(async () => last('pan').onUpdate({ translationY: 130 }));
    expect(screen.getByTestId('barra-bubble')).toHaveTextContent('B');
    expect(impactAsync).toHaveBeenCalledTimes(1);
    expect(progress.value).toBeCloseTo(130 / 300);

    await act(async () => last('pan').onUpdate({ translationY: 900 }));
    expect(calls.onDrag).toHaveBeenLastCalledWith(1);
    expect(screen.getByTestId('barra-bubble')).toHaveTextContent('C');

    await act(async () => last('pan').onFinalize());
    expect(calls.onRelease).toHaveBeenCalled();
    expect(screen.queryByTestId('barra-bubble')).toBeNull();
  });
});
