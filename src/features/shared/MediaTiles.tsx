import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { BusyIcon, Column, EASE_OUT_POINTS, Icon, Note, Press, Text, duration, layout, radius, shadows, spacing, useScreenBlocked, themed, useColors, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';
import type { MediaPicker, RejectedTile } from './useMediaPicker';

const SIZE = 104;
const STEP = SIZE + spacing.s8;
const HOLD_MS = 220;
const glide = Easing.bezier(...EASE_OUT_POINTS);
const buzz = () => { Haptics.selectionAsync().catch(() => undefined); };

interface TileProps { file: PreparedMediaFile; index: number; count: number; columns: number; onMove: (uri: string, to: number) => void; onRemove: (uri: string) => void }

function RemoveMark({ onPress, testID }: { onPress: () => void; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  return (
    <Press testID={testID} accessibilityLabel={t('photo.remove')} onPress={onPress} style={styles.remove}>
      <View style={styles.removeMark}><Icon name="close" size={15} color={colors.textOnBrand} strokeWidth={2.6} /></View>
    </Press>
  );
}

function RejectedTileView({ file, index, style, onRemove }: { file: RejectedTile; index: number; style: ViewStyle; onRemove: (file: RejectedTile) => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <View style={[styles.tile, styles.placed, style]}>
      <View testID={`rejected-${index}`} accessible accessibilityRole="image" accessibilityLabel={file.reason} style={[styles.image, styles.rejected]}>
        {file.preview ? <Image testID={`rejected-image-${index}`} source={{ uri: file.preview }} style={[styles.poster, styles.dimmed]} contentFit="cover" /> : null}
        <View style={styles.warning}><Icon name="warning" size={22} color={colors.warning} /></View>
        <View style={styles.name}><Text variant="caption" weight="semibold" align="center" numberOfLines={1} maxFontSizeMultiplier={1.3}>{file.name}</Text></View>
      </View>
      <RemoveMark testID={`remove-rejected-${index}`} onPress={() => onRemove(file)} />
    </View>
  );
}

function Tile({ file, index, count, columns, onMove, onRemove }: TileProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const blocked = useScreenBlocked();
  const { uri } = file;
  const left = (index % columns) * STEP;
  const top = Math.floor(index / columns) * STEP;
  const x = useSharedValue(left);
  const y = useSharedValue(top);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const lift = useSharedValue(0);
  const slot = useSharedValue(index);
  const [held, setHeld] = useState(false);
  const time = reduced ? 0 : duration.pill;

  useEffect(() => {
    if (held) return;
    x.set(withTiming(left, { duration: time, easing: glide }));
    y.set(withTiming(top, { duration: time, easing: glide }));
  }, [held, left, time, top, x, y]);

  const drag = Gesture.Pan()
    .enabled(count > 1 && !blocked)
    .activateAfterLongPress(HOLD_MS)
    .onStart(() => {
      startX.set(x.get());
      startY.set(y.get());
      slot.set(index);
      lift.set(withTiming(1, { duration: duration.press }));
      scheduleOnRN(setHeld, true);
      scheduleOnRN(buzz);
    })
    .onUpdate((event) => {
      x.set(startX.get() + event.translationX);
      y.set(startY.get() + event.translationY);
      const column = Math.min(columns - 1, Math.max(0, Math.round(x.get() / STEP)));
      const to = Math.min(count - 1, Math.max(0, Math.round(y.get() / STEP) * columns + column));
      if (to === slot.get()) return;
      slot.set(to);
      scheduleOnRN(onMove, uri, to);
    })
    .onFinalize(() => {
      lift.set(withTiming(0, { duration: duration.press }));
      scheduleOnRN(setHeld, false);
    });
  const style = useAnimatedStyle(() => ({ zIndex: lift.get() > 0 ? 1 : 0, transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: 1 + lift.get() * 0.06 }] as const }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View style={[styles.tile, styles.placed, held ? styles.held : null, style]}>
        <View
          testID={`media-${index}`}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('photo.position', { index: index + 1, total: count })}
          accessibilityActions={[...(index > 0 ? [{ name: 'before', label: t('photo.moveBefore') }] : []), ...(index < count - 1 ? [{ name: 'after', label: t('photo.moveAfter') }] : [])]}
          onAccessibilityAction={({ nativeEvent }) => onMove(uri, index + (nativeEvent.actionName === 'before' ? -1 : 1))}
        >
          {file.mediaType === 'video' ? (
            <View style={[styles.image, styles.video]}>
              {file.poster ? <Image testID={`poster-${index}`} source={{ uri: file.poster }} style={styles.poster} contentFit="cover" /> : null}
              <View style={styles.play}><Icon name="play" size={18} color={colors.textOnBrand} fill={colors.textOnBrand} /></View>
            </View>
          ) : <Image source={{ uri }} style={styles.image} contentFit="cover" />}
        </View>
        <RemoveMark onPress={() => onRemove(uri)} />
      </Animated.View>
    </GestureDetector>
  );
}

export function MediaTiles({ picker }: { picker: MediaPicker }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { files, rejected, add, remove, removeRejected, move, isPreparing, isFull } = picker;
  const [columns, setColumns] = useState(3);
  const stable = useMemo(() => files.map((file, index) => ({ file, index })).sort((a, b) => (a.file.uri < b.file.uri ? -1 : 1)), [files]);
  const shown = files.length + rejected.length;
  const cells = shown + (isFull ? 0 : 1);
  const cellAt = (cell: number) => ({ left: (cell % columns) * STEP, top: Math.floor(cell / columns) * STEP });
  return (
    <Column gap={spacing.s14}>
      <View onLayout={({ nativeEvent }) => setColumns(Math.max(1, Math.floor((nativeEvent.layout.width + spacing.s8) / STEP)))} style={{ height: Math.ceil(cells / columns) * STEP - spacing.s8 }}>
        {stable.map(({ file, index }) => <Tile key={file.uri} file={file} index={index} count={files.length} columns={columns} onMove={move} onRemove={remove} />)}
        {rejected.map((file, index) => <RejectedTileView key={`${index}-${file.name}`} file={file} index={index} style={cellAt(files.length + index)} onRemove={removeRejected} />)}
        {!isFull ? (
          <Press testID="add-media" accessibilityLabel={t('photo.add')} onPress={add} disabled={isPreparing} style={[styles.tile, styles.placed, styles.add, cellAt(shown)]}>
            <BusyIcon busy={isPreparing} name="camera" size={26} color={colors.brandText} spinnerColor={colors.accentText} />
            <Text variant="small" weight="semibold" tone="brand">{t('photo.addShort')}</Text>
          </Press>
        ) : null}
      </View>
      {files.length > 1 ? <Text variant="small" tone="soft">{t('photo.orderHint')}</Text> : null}
      {rejected.map(({ name, reason }, index) => <Note key={`${index}-${name}`} kind="warning" text={reason} />)}
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  tile: { width: SIZE, height: SIZE },
  placed: { position: 'absolute', left: 0, top: 0 },
  held: { borderRadius: radius.note, boxShadow: shadows.high },
  image: { width: SIZE, height: SIZE, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  video: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.brandDark },
  poster: { ...StyleSheet.absoluteFill },
  rejected: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.surfaceAccent },
  dimmed: { opacity: 0.4 },
  warning: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoft },
  name: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.s6, paddingVertical: spacing.s2, backgroundColor: colors.warningSoft },
  play: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scrim },
  remove: { position: 'absolute', right: 0, top: 0, width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  removeMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scrim },
  add: { alignItems: 'center', justifyContent: 'center', gap: spacing.s6, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
}));
