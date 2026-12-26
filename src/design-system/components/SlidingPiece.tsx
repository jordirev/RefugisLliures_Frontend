import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { duration, EASE_GLIDE_POINTS } from '../tokens';
import { follow } from './pageFollow';

const glide = Easing.bezier(...EASE_GLIDE_POINTS);
/** Més allargada, les puntes rodones es veurien aixafades. */
const MAX_STRETCH = 0.35;

interface SlidingPieceProps {
  index: number;
  count: number;
  gap: number;
  inset: number;
  /** Posició de les pàgines que es passen lliscant: la peça va amb el dit. */
  position?: SharedValue<number>;
  /** Amplada de cada opció, si la fila ja la sap. Sense, es reparteix l'espai de la fila. */
  item?: number;
  style: StyleProp<ViewStyle>;
}

/**
 * Peça que marca l'opció triada d'una fila d'opcions iguals. En canviar, la vora de davant
 * surt primer i la del darrere l'atrapa: la peça s'allarga cap a l'opció nova i es torna a encongir.
 * Va de primer fill de la fila; `inset` i `gap` són el marge i la separació de la fila.
 */
export function SlidingPiece({ index, count, gap, inset, position, item: given, style }: SlidingPieceProps) {
  const [width, setWidth] = useState(0);
  const item = given ?? (width - gap * (count - 1)) / count;
  return (
    <View pointerEvents="none" style={[styles.track, { top: inset, bottom: inset, left: inset, right: inset }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {/* `key`: amb una altra mida, la peça comença de nou i no arrossega el pas d'abans */}
      {item <= 0 || index < 0 ? null
        : position ? <Following key={item} position={position} last={count - 1} width={item} step={item + gap} style={style} />
          : <Tapped x={index * (item + gap)} width={item} style={style} />}
    </View>
  );
}

/** Va amb les pàgines, tant si les mou el dit com si s'ha tocat una opció. */
function Following({ position, last, width, step, style }: { position: SharedValue<number>; last: number; width: number; step: number; style: StyleProp<ViewStyle> }) {
  const moving = useAnimatedStyle(() => {
    const { center, stretch } = follow(position.value, last);
    return { transform: [{ translateX: center * step }, { scaleX: stretch }] as const };
  });
  return <Reanimated.View style={[styles.piece, style, { width }, moving]} />;
}

/**
 * Només es mou amb `transform` i amb l'`Animated` natiu: Reanimated atura els seus canvis mentre React
 * pinta, i en canviar de pestanya la peça anava a batzegades.
 */
function Tapped({ x, width, style }: { x: number; width: number; style: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [{ lead, tail }] = useState(() => ({ lead: new Animated.Value(x), tail: new Animated.Value(x) }));
  const placedAt = useRef(width);
  useLayoutEffect(() => {
    // En canviar de mida no s'ha triat res: la peça es posa a lloc i prou
    const still = reduced || placedAt.current !== width;
    placedAt.current = width;
    if (still) {
      lead.setValue(x);
      tail.setValue(x);
      return;
    }
    const to = (edge: Animated.Value, time: number) => Animated.timing(edge, { toValue: x, duration: time, easing: glide, useNativeDriver: Platform.OS !== 'web' });
    Animated.parallel([to(lead, duration.stretchLead), to(tail, duration.stretchTail)]).start();
  }, [x, width, reduced, lead, tail]);
  return (
    <Animated.View
      style={[styles.piece, style, { width, transform: [
        { translateX: Animated.multiply(Animated.add(lead, tail), 0.5) },
        { scaleX: Animated.subtract(lead, tail).interpolate({ inputRange: [-width * MAX_STRETCH, 0, width * MAX_STRETCH], outputRange: [1 + MAX_STRETCH, 1, 1 + MAX_STRETCH], extrapolate: 'clamp' }) },
      ] }]}
    />
  );
}

const styles = StyleSheet.create({ track: { position: 'absolute' }, piece: { position: 'absolute', top: 0, bottom: 0, left: 0 } });
