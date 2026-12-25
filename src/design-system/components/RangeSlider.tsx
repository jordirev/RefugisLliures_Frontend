import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { layout, shadows, spacing } from '../tokens';
import { themed, useThemed } from '../theme';
import { Column, Row, Text } from '../primitives';

const THUMB = 28;

interface ThumbProps {
  value: number; min: number; max: number; step: number; lower: number; upper: number; width: number; label: string; valueText: string;
  /** On és el polze, en píxels. La barra també la llegeix, i així van junts. */
  position: SharedValue<number>;
  onChange: (value: number) => void;
}

/** El polze segueix el dit al fil d'interfície; React només rep els canvis de pas. */
function Thumb({ value, min, max, step, lower, upper, width, label, valueText, position, onChange }: ThumbProps) {
  const styles = useThemed(sheet);
  const ratio = (value - min) / (max - min);
  const start = useSharedValue(0);
  const last = useSharedValue(value);
  const dragging = useSharedValue(false);

  useEffect(() => {
    if (dragging.get()) return;
    position.set(ratio * width);
    last.set(value);
  }, [dragging, last, position, ratio, value, width]);

  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-12, 12])
    .hitSlop(12)
    .onStart(() => {
      dragging.set(true);
      start.set(position.get());
    })
    .onUpdate((event) => {
      if (width <= 0) return;
      const lowest = ((lower - min) / (max - min)) * width;
      const highest = ((upper - min) / (max - min)) * width;
      const next = Math.min(highest, Math.max(lowest, start.get() + event.translationX));
      position.set(next);
      const stepped = Math.round((min + (next / width) * (max - min)) / step) * step;
      if (stepped !== last.get()) {
        last.set(stepped);
        scheduleOnRN(onChange, stepped);
      }
    })
    .onFinalize(() => {
      dragging.set(false);
    });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() - THUMB / 2 }] }));
  const nudge = (delta: number) => onChange(Math.min(upper, Math.max(lower, value + delta)));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? step : -step)}
        style={[styles.thumb, style]}
      />
    </GestureDetector>
  );
}

export interface RangeSliderProps {
  label: string; summary: string; min: number; max: number; step: number; value: readonly [number, number];
  minLabel: string; maxLabel: string; fromLabel: string; toLabel: string;
  onChange: (value: [number, number]) => void;
}

export function RangeSlider({ label, summary, min, max, step, value, minLabel, maxLabel, fromLabel, toLabel, onChange }: RangeSliderProps) {
  const styles = useThemed(sheet);
  const [width, setWidth] = useState(0);
  const [from, to] = value;
  const setFrom = useCallback((next: number) => onChange([next, to]), [onChange, to]);
  const setTo = useCallback((next: number) => onChange([from, next]), [onChange, from]);
  const fromX = useSharedValue(0);
  const toX = useSharedValue(0);
  const range = useAnimatedStyle(() => ({ left: fromX.get(), width: Math.max(0, toX.get() - fromX.get()) }));
  return (
    <Column gap={spacing.s4}>
      <Row gap={spacing.s8}>
        <Text variant="card" style={styles.flex}>{label}</Text>
        <Text weight="semibold" tone="accent" numeric>{summary}</Text>
      </Row>
      <View style={styles.area}>
        <View style={styles.rail} />
        <View style={styles.inner} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          <Animated.View testID="range-bar" style={[styles.range, range]} />
          <Thumb value={from} min={min} max={max} step={step} lower={min} upper={to - step} width={width} label={fromLabel} valueText={String(from)} position={fromX} onChange={setFrom} />
          <Thumb value={to} min={min} max={max} step={step} lower={from + step} upper={max} width={width} label={toLabel} valueText={String(to)} position={toX} onChange={setTo} />
        </View>
      </View>
      <Row justify="space-between" style={styles.ends}>
        <Text variant="caption" tone="soft">{minLabel}</Text>
        <Text variant="caption" tone="soft">{maxLabel}</Text>
      </Row>
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  area: { height: layout.touch, justifyContent: 'center' },
  rail: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: colors.track },
  inner: { height: layout.touch, marginHorizontal: THUMB / 2 },
  range: { position: 'absolute', top: 20, height: 4, backgroundColor: colors.accent },
  thumb: { position: 'absolute', top: 8, left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: colors.thumb, boxShadow: shadows.marker },
  ends: { marginTop: -4 },
}));
