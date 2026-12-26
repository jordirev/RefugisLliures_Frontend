/** Les fotos s'han de veure bé: ni a 16 píxels ni amb la miniatura estirada. */
import React from 'react';
import { PixelRatio } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Photo } from '../../../design-system';

const source = { uri: 'https://x/thumb', cacheKey: 'a#thumb', blurhash: 'LKO2', large: { uri: 'https://x/full', cacheKey: 'a' } };
const image = () => screen.getByTestId('foto-image');
const large = () => screen.queryByTestId('foto-large');
const layout = (width: number, height: number) => act(async () => { fireEvent(screen.getByTestId('foto'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } }); });
beforeEach(() => { jest.spyOn(PixelRatio, 'get').mockReturnValue(2.8); });
afterEach(() => jest.restoreAllMocks());

it('l\'esborrany va a part: dins de la font, la foto es descodificaria a 16 × 16', async () => {
  await render(<Photo testID="foto" source={source} />);
  expect(image().props.source).toEqual({ uri: 'https://x/thumb', cacheKey: 'a#thumb' });
  expect(image().props.placeholder).toEqual({ blurhash: 'LKO2' });
});

it('en una targeta n\'hi ha prou amb la miniatura; a tot l\'ample carrega la completa quan la miniatura ja es veu', async () => {
  const onLoading = jest.fn();
  await render(<Photo testID="foto" source={source} onLoading={onLoading} />);
  const loaded = () => act(async () => { image().props.onLoadEnd(); });
  await layout(104, 104);
  expect(image().props.source.uri).toBe('https://x/thumb');
  await layout(384, 330);
  expect(image().props.source.uri).toBe('https://x/thumb');
  await loaded();
  // La miniatura es queda a sota: si es canviés per la completa, Android ensenyaria el fons un instant
  expect(large()!.props.source).toEqual({ uri: 'https://x/full', cacheKey: 'a' });
  expect(image().props.source.uri).toBe('https://x/thumb');
  // Encara queda la completa: fins que no hi és, continua carregant
  expect(onLoading).not.toHaveBeenCalledWith(false);
  await act(async () => { large()!.props.onLoadEnd(); });
  expect(onLoading).toHaveBeenLastCalledWith(false);
});

it('la mateixa foto amb una altra adreça signada no es torna a pintar; una altra foto, sí', async () => {
  await render(<Photo testID="foto" source={source} />);
  await act(async () => { image().props.onLoad(); });
  await screen.rerender(<Photo testID="foto" source={{ ...source, uri: 'https://x/thumb?signat=2' }} />);
  expect(image().props.source.uri).toBe('https://x/thumb');
  await screen.rerender(<Photo testID="foto" source={{ uri: 'https://x/altra', cacheKey: 'b' }} />);
  expect(image().props.source.uri).toBe('https://x/altra');
});

it('sense foto completa (un vídeo) o amb una il·lustració, ensenya el que hi ha', async () => {
  await render(<Photo testID="foto" source={{ uri: 'https://x/poster' }} />);
  await layout(384, 330);
  expect(image().props.source.uri).toBe('https://x/poster');
  expect(large()).toBeNull();
  await screen.rerender(<Photo testID="foto" source={7} />);
  expect(image().props.source).toBe(7);
});
