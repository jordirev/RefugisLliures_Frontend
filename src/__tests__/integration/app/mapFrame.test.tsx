/** El pont entre l'app i la pàgina del mapa, al telèfon i al navegador. */
import React, { createRef } from 'react';
import { act, render } from '@testing-library/react-native';
import type { MapFrameHandle } from '../../../features/map/components/MapFrame.types';

const mockInject = jest.fn();
let mockProps: any;
jest.mock('react-native-webview', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react');
  return { WebView: forwardRef((props: any, ref: any) => { mockProps = props; useImperativeHandle(ref, () => ({ injectJavaScript: mockInject })); return null; }) };
});

import { MapFrame } from '../../../features/map/components/MapFrame';
import { MapFrame as WebMapFrame } from '../../../features/map/components/MapFrame.web';

const options = { view: { lat: 42.6, lng: 0.6, zoom: 8 }, layer: 'osm', picker: false } as any;

describe('Al telèfon', () => {
  it('passa els missatges en els dos sentits i ignora els que no entén', async () => {
    const onEvent = jest.fn();
    const ref = createRef<MapFrameHandle>();
    await render(<MapFrame ref={ref} options={options} onEvent={onEvent} title="Mapa" />);
    mockProps.onMessage({ nativeEvent: { data: '{"type":"ready"}' } });
    mockProps.onMessage({ nativeEvent: { data: 'soroll' } });
    expect(onEvent.mock.calls).toEqual([[{ type: 'ready' }]]);
    ref.current!.send({ type: 'select', id: 'a\u2028b' });
    expect(mockInject).toHaveBeenCalledWith(expect.stringContaining('{"type":"select","id":"ab"}'));
  });

  it('la pàgina del mapa no pot navegar enlloc més', async () => {
    await render(<MapFrame options={options} onEvent={jest.fn()} title="Mapa" />);
    const allows = (url: string) => mockProps.onShouldStartLoadWithRequest({ url });
    expect([allows('https://refugislliures.cat/'), allows('about:blank'), allows('https://exemple.com')]).toEqual([true, true, false]);
  });
});

describe('Al navegador', () => {
  const listeners = new Set<(event: any) => void>();
  const page = { postMessage: jest.fn() };
  const saved = { add: window.addEventListener, remove: window.removeEventListener, location: window.location };
  // El node de prova no és cap iframe: hi falta `contentWindow`
  beforeAll(() => Object.defineProperty(Object.prototype, 'contentWindow', { get: () => page, configurable: true }));
  afterAll(() => { delete (Object.prototype as any).contentWindow; });
  beforeAll(() => Object.assign(window, { addEventListener: (_type: string, fn: any) => listeners.add(fn), removeEventListener: (_type: string, fn: any) => listeners.delete(fn), location: { origin: 'https://app' } }));
  afterAll(() => Object.assign(window, { addEventListener: saved.add, removeEventListener: saved.remove, location: saved.location }));

  it('només escolta el seu mapa i només li parla a ell', async () => {
    const onEvent = jest.fn();
    const ref = createRef<MapFrameHandle>();
    const { unmount } = await render(<WebMapFrame ref={ref} options={options} onEvent={onEvent} title="Mapa" />);
    const receive = (event: object) => act(async () => { listeners.forEach((fn) => fn({ origin: 'https://app', source: page, data: { source: 'refugis-map', text: '{"type":"ready"}' }, ...event })); });
    await receive({ origin: 'https://exemple.com' });
    await receive({ source: {} });
    await receive({ data: { source: 'altre' } });
    expect(onEvent).not.toHaveBeenCalled();
    await receive({});
    expect(onEvent).toHaveBeenCalledWith({ type: 'ready' });
    ref.current!.send({ type: 'select', id: null });
    expect(page.postMessage).toHaveBeenCalledWith({ source: 'refugis-app', command: { type: 'select', id: null } }, 'https://app');
    await unmount();
    expect(listeners.size).toBe(0);
  });
});
