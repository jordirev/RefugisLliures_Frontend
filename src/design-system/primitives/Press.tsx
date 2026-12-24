import React, { useState } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeOut } from '../tokens';
import { useScreenBlocked } from './submit';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const BLOCKED_OPACITY = 0.42;

export interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Les files senceres canvien d'opacitat i no de mida. */
  feedback?: 'scale' | 'fade' | 'none';
  /** El botó que espera el servidor no s'apaga amb la resta. */
  ownsSubmit?: boolean;
}

/** Tot el que es toca passa per aquí: resposta immediata al dit i bloqueig mentre s'espera el servidor. */
export function Press({ style, children, feedback = 'scale', ownsSubmit, disabled, onPressIn, onPressOut, ...rest }: PressProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const blocked = useScreenBlocked() && !ownsSubmit;
  const scale = pressed && feedback === 'scale' && !reduced ? 0.97 : 1;
  const opacity = blocked ? BLOCKED_OPACITY : pressed && feedback !== 'none' ? (feedback === 'scale' ? 0.9 : 0.72) : 1;

  return (
    <AnimatedPressable
      accessibilityRole="button"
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
