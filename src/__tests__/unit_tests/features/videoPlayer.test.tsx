import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useVideoPlayer } from 'expo-video';
import { VideoPlayer } from '../../../features/shared/VideoPlayer';

jest.mock('../../../hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, values?: object) => (values ? `${key} ${Object.values(values).join(' ')}` : key) }),
}));

function fakePlayer({ duration = 48, currentTime = 0 } = {}) {
  const listeners: Record<string, ((payload: any) => void)[]> = {};
  const emit = (name: string, payload?: object) => act(async () => { listeners[name]?.forEach((listener) => listener(payload)); });
  const player = {
    playing: false, status: 'readyToPlay', duration, currentTime, timeUpdateEventInterval: 0,
    play: jest.fn(), pause: jest.fn(), replay: jest.fn(),
    addListener: (name: string, listener: (payload: any) => void) => {
      (listeners[name] ??= []).push(listener);
      return { remove: () => { listeners[name] = listeners[name].filter((one) => one !== listener); } };
    },
  };
  const playing = (isPlaying: boolean) => { player.playing = isPlaying; return emit('playingChange', { isPlaying }); };
  const at = (seconds: number) => { player.currentTime = seconds; return emit('timeUpdate', { currentTime: seconds }); };
  const status = (value: string) => { player.status = value; return emit('statusChange', { status: value }); };
  return { player, emit, playing, at, status };
}

const show = async (fake: ReturnType<typeof fakePlayer>, props: { active?: boolean } = {}) => {
  (useVideoPlayer as jest.Mock).mockImplementation((_uri, setup) => { React.useState(() => setup?.(fake.player)); return fake.player; });
  await render(<VideoPlayer testID="video" uri="https://x/v.mp4" {...props} />);
};
const press = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); });
const areControlsShown = () => screen.queryByTestId('video-toggle') !== null;

afterEach(() => jest.useRealTimers());

it('el vídeo es veu sencer, sense els controls del sistema, i s\'atura quan se\'n passa a un altre', async () => {
  const fake = fakePlayer();
  await show(fake);
  expect((useVideoPlayer as jest.Mock).mock.calls[0][0]).toBe('https://x/v.mp4');
  expect(screen.getByTestId('video').props).toMatchObject({ contentFit: 'contain', nativeControls: false });
  expect(fake.player.pause).not.toHaveBeenCalled();
  await screen.rerender(<VideoPlayer testID="video" uri="https://x/v.mp4" active={false} />);
  expect(fake.player.pause).toHaveBeenCalledTimes(1);
});

it('diu el temps que porta i el total', async () => {
  const fake = fakePlayer({ duration: 65.4 });
  await show(fake);
  expect(fake.player.timeUpdateEventInterval).toBeGreaterThan(0);
  expect(screen.getByText('0:00 / 1:05')).toBeTruthy();
  await fake.at(12.9);
  expect(screen.getByText('0:12 / 1:05')).toBeTruthy();
});

it.each([NaN, 0, Infinity])('mentre no se sap la durada (%s), no se n\'inventa cap', async (duration) => {
  const fake = fakePlayer({ duration });
  await show(fake);
  expect(screen.queryByTestId('video-time')).toBeNull();
  fake.player.duration = 9;
  await fake.status('readyToPlay');
  await fake.at(1);
  expect(screen.getByText('0:01 / 0:09')).toBeTruthy();
});

it('el botó del mig reprodueix i pausa', async () => {
  const fake = fakePlayer();
  await show(fake);
  expect(screen.getByLabelText('photo.player.play')).toBeTruthy();
  await press('video-toggle');
  expect(fake.player.play).toHaveBeenCalledTimes(1);
  await fake.playing(true);
  expect(screen.getByLabelText('photo.player.pause')).toBeTruthy();
  await press('video-toggle');
  expect(fake.player.pause).toHaveBeenCalledTimes(1);
});

it('quan s\'ha acabat, torna a començar', async () => {
  const fake = fakePlayer();
  await show(fake);
  await fake.at(48);
  await press('video-toggle');
  expect(fake.player.replay).toHaveBeenCalledTimes(1);
  expect(fake.player.play).not.toHaveBeenCalled();
});

it.each([
  ['video-forward', 20, 30],
  ['video-forward', 45, 48],
  ['video-back', 20, 10],
  ['video-back', 4, 0],
])('%s des del segon %d va al %d, també en pausa', async (button, from, to) => {
  const fake = fakePlayer();
  await show(fake);
  await fake.at(from);
  await press(button);
  expect(fake.player.currentTime).toBe(to);
  expect(screen.getByText(`0:${String(to).padStart(2, '0')} / 0:48`)).toBeTruthy();
});

it('mentre es reprodueix els controls s\'amaguen sols, i un toc els torna', async () => {
  jest.useFakeTimers();
  const fake = fakePlayer();
  await show(fake);
  await act(async () => { jest.advanceTimersByTime(10_000); });
  expect(areControlsShown()).toBe(true);
  await fake.playing(true);
  await act(async () => { jest.advanceTimersByTime(10_000); });
  expect(areControlsShown()).toBe(false);
  await press('video-area');
  expect(areControlsShown()).toBe(true);
  await press('video-area');
  expect(areControlsShown()).toBe(false);
  await fake.playing(false);
  expect(areControlsShown()).toBe(true);
});

it('saltar fa durar més els controls', async () => {
  jest.useFakeTimers();
  const fake = fakePlayer();
  await show(fake);
  await fake.playing(true);
  await act(async () => { jest.advanceTimersByTime(2_000); });
  await press('video-forward');
  await act(async () => { jest.advanceTimersByTime(2_000); });
  expect(areControlsShown()).toBe(true);
});

it('si no es pot reproduir, ho diu i no deixa botons que no fan res', async () => {
  const fake = fakePlayer();
  await show(fake);
  await fake.status('error');
  expect(screen.getByText('photo.player.failed')).toBeTruthy();
  expect(areControlsShown()).toBe(false);
});
