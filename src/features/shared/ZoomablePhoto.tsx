import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { Image, type ImageSource } from 'expo-image';
import { EASE_OUT_POINTS, duration } from '../../design-system';

export interface PhotoSize { width: number; height: number }

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

export function ZoomablePhoto({ source, width, height, label, active, onZoom, onSize }: { source: ImageSource; width: number; height: number; label: string; active: boolean; onZoom: (zoomed: boolean) => void; onSize?: (size: PhotoSize) => void }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const timing = { duration: reduced ? 0 : duration.fold, easing: Easing.bezier(...EASE_OUT_POINTS) };

  useEffect(() => {
    if (active) return;
    scale.set(1);
    x.set(0);
    y.set(0);
  }, [active, scale, x, y]);

  const settle = (next: number) => {
    'worklet';
    const limitX = ((next - 1) * width) / 2;
    const limitY = ((next - 1) * height) / 2;
    scale.set(withTiming(next, timing));
    x.set(withTiming(Math.min(limitX, Math.max(-limitX, x.get())), timing));
    y.set(withTiming(Math.min(limitY, Math.max(-limitY, y.get())), timing));
    scheduleOnRN(onZoom, next > 1);
  };
  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.set(scale.get());
    })
    .onUpdate((event) => {
      scale.set(Math.min(MAX_SCALE, Math.max(0.8, startScale.get() * event.scale)));
    })
    .onEnd(() => settle(Math.max(1, scale.get())));
  const pan = Gesture.Pan()
    .averageTouches(true)
    .manualActivation(true)
    .onTouchesMove((_event, state) => {
      if (scale.get() > 1) state.activate();
      else state.fail();
    })
    .onStart(() => {
      startX.set(x.get());
      startY.set(y.get());
    })
    .onUpdate((event) => {
      x.set(startX.get() + event.translationX);
      y.set(startY.get() + event.translationY);
    })
    .onEnd(() => settle(scale.get()));
  const doubleTap = Gesture.Tap().numberOfTaps(2).onEnd(() => {
    if (scale.get() > 1) {
      x.set(withTiming(0, timing));
      y.set(withTiming(0, timing));
      settle(1);
    } else settle(DOUBLE_TAP_SCALE);
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] as const }));

  return (
    <GestureDetector gesture={Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan))}>
      <Animated.View style={[styles.photo, { width, height }, style]} accessible accessibilityRole="image" accessibilityLabel={label}>
        <Image source={source} style={{ width, height }} contentFit="contain" transition={duration.color} onLoad={({ source: { width: w, height: h } }) => onSize?.({ width: w, height: h })} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ photo: { overflow: 'visible' } });
