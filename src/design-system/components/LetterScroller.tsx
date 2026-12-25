import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';
import { useTranslation } from '../../hooks/useTranslation';
import { duration, easeOut, radius, shadows, spacing } from '../tokens';
import { themed, useThemed } from '../theme';
import { Text } from '../primitives';

/** Alçada de la peça que s'agafa. */
const THUMB = 64;
const BUBBLE = 72;
/** S'agafa més enllà del que es veu, però sense tapar el cor de les targetes. */
const GRIP = 38;
/** Pas de la barra per a qui la mou amb el lector de pantalla. */
const STEP = 0.1;

const within = (fraction: number) => {
  'worklet';
  return Math.min(1, Math.max(0, fraction));
};

interface LetterScrollerProps {
  /** On és la llista: 0 a dalt de tot, 1 al final. La llista l'escriu quan es desplaça i la barra quan s'arrossega. */
  progress: SharedValue<number>;
  letterAt: (fraction: number) => string;
  onGrab: () => void;
  onDrag: (fraction: number) => void;
  onRelease: () => void;
  testID?: string;
}

/** Barra al costat d'una llista llarga. S'arrossega amunt i avall, i la lletra on s'és va al costat del dit. */
export function LetterScroller({ progress, letterAt, onGrab, onDrag, onRelease, testID }: LetterScrollerProps) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const [letter, setLetter] = useState<string | null>(null);
  const last = useRef('');
  const [spoken, setSpoken] = useState(0);
  const travel = useSharedValue(1);
  const from = useSharedValue(0);

  const show = (fraction: number, buzz: boolean) => {
    const next = letterAt(fraction);
    if (next === last.current) return;
    last.current = next;
    setLetter(next);
    if (buzz) impactAsync(ImpactFeedbackStyle.Medium).catch(() => undefined);
  };
  const grab = (fraction: number) => {
    onGrab();
    show(fraction, false);
  };
  const drag = (fraction: number) => {
    onDrag(fraction);
    show(fraction, true);
  };
  const release = () => {
    last.current = '';
    setLetter(null);
    onRelease();
  };
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin(() => {
      from.value = progress.value;
      scheduleOnRN(grab, progress.value);
    })
    .onUpdate((event) => {
      const next = within(from.value + event.translationY / travel.value);
      if (next === progress.value) return;
      progress.value = next;
      scheduleOnRN(drag, next);
    })
    .onFinalize(() => scheduleOnRN(release));
  const step = (by: number) => {
    const next = within(progress.value + by);
    progress.value = next;
    onGrab();
    onDrag(next);
    onRelease();
    setSpoken(next);
  };
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: progress.value * travel.value }] }));
  const held = letter !== null;

  return (
    <View style={styles.track} pointerEvents="box-none" onLayout={({ nativeEvent }) => { travel.value = Math.max(1, nativeEvent.layout.height - THUMB); }}>
      <Animated.View style={[styles.place, place]} pointerEvents="box-none">
        {held ? <View pointerEvents="none" style={styles.bubble} testID={testID ? `${testID}-bubble` : undefined}><Text variant="title" tone="onBrand" maxFontSizeMultiplier={1}>{letter}</Text></View> : null}
        <GestureDetector gesture={pan}>
          <View
            collapsable={false}
            testID={testID}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('ds.letters')}
            accessibilityValue={{ text: letterAt(spoken) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? STEP : -STEP)}
            style={styles.grip}
          >
            <View style={[styles.thumb, held ? styles.held : null]} />
          </View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  track: { ...StyleSheet.absoluteFill },
  place: { position: 'absolute', top: 0, left: 0, right: 0, height: THUMB },
  grip: { position: 'absolute', right: 0, width: GRIP, height: THUMB, alignItems: 'flex-end', justifyContent: 'center', paddingRight: spacing.s6 },
  thumb: { width: 7, height: THUMB - spacing.s8, borderRadius: radius.pill, backgroundColor: colors.accent, transitionProperty: 'transform', transitionDuration: duration.press, transitionTimingFunction: easeOut } as any,
  held: { transform: [{ scaleX: 1.6 }] },
  bubble: { position: 'absolute', right: GRIP + spacing.s20, top: (THUMB - BUBBLE) / 2, width: BUBBLE, height: BUBBLE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent, boxShadow: shadows.low },
}));
