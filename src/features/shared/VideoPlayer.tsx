import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

/** Vídeo amb els controls del telèfon. S'atura quan deixa de ser actiu. */
export function VideoPlayer({ uri, active = true, style, testID }: { uri: string; active?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const player = useVideoPlayer(uri);
  useEffect(() => {
    if (!active) player.pause();
  }, [active, player]);
  return <VideoView testID={testID} player={player} style={style} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} />;
}
