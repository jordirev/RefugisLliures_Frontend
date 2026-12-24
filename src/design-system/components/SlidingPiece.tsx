import React, { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeOut } from '../tokens';

/**
 * Peça que marca l'opció triada d'una fila d'opcions iguals. En canviar, la vora de davant
 * surt primer i la del darrere l'atrapa: la peça s'allarga cap a l'opció nova i es torna a encongir.
 * Va de primer fill de la fila; `inset` i `gap` són el marge i la separació de la fila.
 */
export function SlidingPiece({ index, count, gap, inset, style }: { index: number; count: number; gap: number; inset: number; style: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [move, setMove] = useState({ index, forward: true });
  if (move.index !== index) setMove({ index, forward: index > move.index });
  const item = (width - gap * (count - 1)) / count;
  const left = index * (item + gap);
  return (
    <View pointerEvents="none" style={[styles.track, { top: inset, bottom: inset, left: inset, right: inset }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width && index >= 0 ? <Animated.View style={[styles.piece, style, reduced ? null : move.forward ? motion.forward : motion.back, { left, right: width - left - item }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ track: { position: 'absolute' }, piece: { position: 'absolute', top: 0, bottom: 0 } });
const edges = (left: number, right: number) => ({ transitionProperty: ['left', 'right'] as ('left' | 'right')[], transitionDuration: [left, right], transitionTimingFunction: easeOut });
const motion = { forward: edges(duration.stretchTail, duration.stretchLead), back: edges(duration.stretchLead, duration.stretchTail) };
