import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { duration, EASE_GLIDE_POINTS } from '../tokens';

const glide = Easing.bezier(...EASE_GLIDE_POINTS);
/** Més allargada, les puntes rodones es veurien aixafades. */
const MAX_STRETCH = 0.35;

/**
 * Peça que marca l'opció triada d'una fila d'opcions iguals. En canviar, la vora de davant
 * surt primer i la del darrere l'atrapa: la peça s'allarga cap a l'opció nova i es torna a encongir.
 * Va de primer fill de la fila; `inset` i `gap` són el marge i la separació de la fila.
 *
 * Només es mou amb `transform` i amb l'`Animated` natiu: Reanimated atura els seus canvis mentre React
 * pinta, i en canviar de pestanya la peça anava a batzegades.
 */
export function SlidingPiece({ index, count, gap, inset, style }: { index: number; count: number; gap: number; inset: number; style: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [{ lead, tail }] = useState(() => ({ lead: new Animated.Value(0), tail: new Animated.Value(0) }));
  const placedAt = useRef(0);
  const item = (width - gap * (count - 1)) / count;
  const x = index * (item + gap);
  const shown = width > 0 && index >= 0;

  useLayoutEffect(() => {
    const still = reduced || placedAt.current !== width;
    placedAt.current = shown ? width : 0;
    if (!shown) return;
    if (still) {
      lead.setValue(x);
      tail.setValue(x);
      return;
    }
    const to = (edge: Animated.Value, time: number) => Animated.timing(edge, { toValue: x, duration: time, easing: glide, useNativeDriver: Platform.OS !== 'web' });
    Animated.parallel([to(lead, duration.stretchLead), to(tail, duration.stretchTail)]).start();
  }, [shown, x, width, reduced, lead, tail]);

  return (
    <View pointerEvents="none" style={[styles.track, { top: inset, bottom: inset, left: inset, right: inset }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {shown ? (
        <Animated.View
          style={[styles.piece, style, { width: item, transform: [
            { translateX: Animated.multiply(Animated.add(lead, tail), 0.5) },
            { scaleX: Animated.subtract(lead, tail).interpolate({ inputRange: [-item * MAX_STRETCH, 0, item * MAX_STRETCH], outputRange: [1 + MAX_STRETCH, 1, 1 + MAX_STRETCH], extrapolate: 'clamp' }) },
          ] }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ track: { position: 'absolute' }, piece: { position: 'absolute', top: 0, bottom: 0, left: 0 } });
