import React, { createContext, useContext, useState } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeOut } from '../tokens';
import { useScreenBlocked } from './submit';
import { useDelayed } from './useDelayed';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const BLOCKED_OPACITY = 0.42;

/** El que Android espera per saber si és un toc o un moviment. */
const TAP_WAIT = 100;
const SwipedContext = createContext(false);
export const SwipedProvider = SwipedContext.Provider;

export interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  feedback?: 'scale' | 'fade' | 'none';
  ownsSubmit?: boolean;
}

export function Press({ style, children, feedback = 'scale', ownsSubmit, disabled, onPressIn, onPressOut, ...rest }: PressProps) {
  const [pressed, setPressed] = useState(false);
  const swiped = useContext(SwipedContext);
  const reduced = useReducedMotion();
  const blocked = useScreenBlocked() && !ownsSubmit;
  const dimmed = useDelayed(blocked);
  const scale = pressed && feedback === 'scale' && !reduced ? 0.97 : 1;
  const opacity = dimmed ? BLOCKED_OPACITY : pressed && feedback !== 'none' ? (feedback === 'scale' ? 0.9 : 0.72) : 1;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      unstable_pressDelay={swiped ? TAP_WAIT : undefined}
      {...rest}
      disabled={disabled || blocked}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[styles.base, style, { opacity, transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    transitionProperty: ['opacity', 'transform', 'backgroundColor'],
    transitionDuration: [duration.color, duration.press, duration.color],
    transitionTimingFunction: easeOut,
  } as any,
});
