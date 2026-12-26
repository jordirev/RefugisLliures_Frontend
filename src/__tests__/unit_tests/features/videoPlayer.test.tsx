import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { useVideoPlayer } from 'expo-video';
import { VideoPlayer } from '../../../features/shared/VideoPlayer';

it('el vídeo es veu sencer, i s\'atura quan se\'n passa a un altre', async () => {
  const player = { play: jest.fn(), pause: jest.fn() };
  (useVideoPlayer as jest.Mock).mockReturnValue(player);
  await render(<VideoPlayer testID="video" uri="https://x/v.mp4" />);
  expect(useVideoPlayer).toHaveBeenCalledWith('https://x/v.mp4');
  expect(screen.getByTestId('video').props.contentFit).toBe('contain');
  expect(player.pause).not.toHaveBeenCalled();
  await screen.rerender(<VideoPlayer testID="video" uri="https://x/v.mp4" active={false} />);
  expect(player.pause).toHaveBeenCalledTimes(1);
});
