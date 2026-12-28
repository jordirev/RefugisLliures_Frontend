import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated from 'react-native-reanimated';
import { Icon, IconButton, Press, Row, Spinner, Text, duration, easeOut, radius, spacing, themed, useColors, useDelayed, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

const JUMP_SECONDS = 10;
const TICK_SECONDS = 0.25;
const HIDE_MS = 3000;
const END_MARGIN_SECONDS = 0.1;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function VideoPlayer({ uri, active = true, style, testID }: { uri: string; active?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const player = useVideoPlayer(uri, (created) => { created.timeUpdateEventInterval = TICK_SECONDS; });
  const [isPlaying, setIsPlaying] = useState(player.playing);
  const [status, setStatus] = useState(player.status);
  const [time, setTime] = useState(0);
  const [touches, setTouches] = useState(0);
  const [areControlsKept, setAreControlsKept] = useState(true);
  const isWaiting = useDelayed(status === 'loading');

  useEffect(() => {
    const listeners = [
      player.addListener('playingChange', (event) => {
        setIsPlaying(event.isPlaying);
        setAreControlsKept(true);
      }),
      player.addListener('statusChange', (event) => setStatus(event.status)),
      player.addListener('timeUpdate', (event) => setTime(event.currentTime)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, [player]);

  useEffect(() => {
    if (!active) player.pause();
  }, [active, player]);

  useEffect(() => {
    if (!isPlaying || !areControlsKept) return undefined;
    const timer = setTimeout(() => setAreControlsKept(false), HIDE_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, areControlsKept, touches]);

  const total = Number.isFinite(player.duration) && player.duration > 0 ? player.duration : null;
  const hasFailed = status === 'error';
  const areControlsShown = !hasFailed && (!isPlaying || areControlsKept || isWaiting);

  const toggle = () => {
    if (isPlaying) player.pause();
    else if (total !== null && time >= total - END_MARGIN_SECONDS) player.replay();
    else player.play();
  };
  const jump = (seconds: number) => {
    if (total === null) return;
    const next = Math.min(total, Math.max(0, player.currentTime + seconds));
    player.currentTime = next;
    setTime(next);
    setTouches((count) => count + 1);
  };

  return (
    <View style={[style, styles.frame]}>
      <VideoView testID={testID} player={player} style={[styles.fill, styles.whole]} contentFit="contain" nativeControls={false} />
      {hasFailed ? (
        <View style={[styles.fill, styles.center]}><Text tone="onBrand" align="center" style={styles.failed}>{t('photo.player.failed')}</Text></View>
      ) : (
        <Pressable testID="video-area" style={styles.fill} accessibilityRole="button" accessibilityLabel={t('photo.player.controls')} onPress={() => setAreControlsKept(!areControlsShown)} />
      )}
      {areControlsShown ? (
        <Animated.View style={[styles.fill, styles.center, fadeIn]} pointerEvents="box-none">
          <Row gap={spacing.s24}>
            <IconButton testID="video-back" icon="back10" iconSize={28} size={52} color={colors.textOnBrand} style={styles.control} label={t('photo.player.back')} disabled={total === null} onPress={() => jump(-JUMP_SECONDS)} />
            <Press testID="video-toggle" accessibilityLabel={t(isPlaying ? 'photo.player.pause' : 'photo.player.play')} accessibilityState={{ busy: isWaiting }} onPress={toggle} style={[styles.control, styles.toggle]}>
              {isWaiting ? <Spinner color={colors.textOnBrand} size={30} /> : <Icon name={isPlaying ? 'pause' : 'play'} size={32} color={colors.textOnBrand} fill={colors.textOnBrand} />}
            </Press>
            <IconButton testID="video-forward" icon="forward10" iconSize={28} size={52} color={colors.textOnBrand} style={styles.control} label={t('photo.player.forward')} disabled={total === null} onPress={() => jump(JUMP_SECONDS)} />
          </Row>
          {total !== null ? (
            <View testID="video-time" style={styles.time} pointerEvents="none" accessible accessibilityLabel={t('photo.player.time', { time: clock(time), total: clock(total) })}>
              <Text variant="small" weight="semibold" tone="onBrand" numeric>{`${clock(time)} / ${clock(total)}`}</Text>
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const fadeIn = { animationName: { from: { opacity: 0 }, to: { opacity: 1 } }, animationDuration: duration.color, animationTimingFunction: easeOut } as any;

const sheet = themed((colors) => StyleSheet.create({
  frame: { overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill },
  whole: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  control: { backgroundColor: colors.scrim },
  toggle: { width: 72, height: 72, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  time: { position: 'absolute', bottom: spacing.s12, paddingHorizontal: spacing.s12, paddingVertical: spacing.s4, borderRadius: radius.pill, backgroundColor: colors.scrim },
  failed: { paddingHorizontal: spacing.s16, paddingVertical: spacing.s8, borderRadius: radius.note, backgroundColor: colors.scrim },
}));
