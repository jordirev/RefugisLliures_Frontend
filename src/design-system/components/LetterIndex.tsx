import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { selectionAsync } from 'expo-haptics';
import { useTranslation } from '../../hooks/useTranslation';
import { layout, radius, shadows, spacing } from '../tokens';
import { themed, useThemed } from '../theme';
import { Text } from '../primitives';

const WIDTH = 28;
const ROW = 19;

interface LetterIndexProps {
  letters: readonly string[];
  /** Es crida cada cop que el dit canvia de lletra. */
  onPick: (index: number) => void;
  testID?: string;
}

/** Barra de lletres al costat d'una llista llarga: es toca o s'hi passa el dit per saltar-hi, i la lletra surt en gran. */
export function LetterIndex({ letters, onPick, testID }: LetterIndexProps) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const [active, setActive] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const height = useSharedValue(letters.length * ROW);
  const picked = useSharedValue(-1);
  const count = letters.length;

  const pick = (index: number) => {
    setActive(index);
    setAt(index);
    onPick(index);
    selectionAsync().catch(() => undefined);
  };
  const release = () => setActive(null);
  const follow = (y: number) => {
    'worklet';
    const index = Math.min(count - 1, Math.max(0, Math.floor((y / height.value) * count)));
    if (index === picked.value) return;
    picked.value = index;
    scheduleOnRN(pick, index);
  };
  const drag = Gesture.Pan()
    .minDistance(0)
    .hitSlop({ left: spacing.s12 })
    .onBegin((event) => follow(event.y))
    .onUpdate((event) => follow(event.y))
    .onFinalize(() => {
      picked.value = -1;
      scheduleOnRN(release);
    });
  const step = (by: number) => pick(Math.min(count - 1, Math.max(0, at + by)));

  return (
    <View style={styles.box} pointerEvents="box-none">
      <GestureDetector gesture={drag}>
        <View
          collapsable={false}
          testID={testID}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('ds.letters')}
          accessibilityValue={{ text: letters[Math.min(at, count - 1)] }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
          onLayout={(event) => { height.value = event.nativeEvent.layout.height; }}
          style={styles.bar}
        >
          {letters.map((letter, index) => (
            <View key={letter} style={styles.row}><Text variant="caption" weight="bold" tone={index === active ? 'default' : 'accent'} maxFontSizeMultiplier={1} style={styles.letter}>{letter}</Text></View>
          ))}
        </View>
      </GestureDetector>
      {active !== null && letters[active] ? <View pointerEvents="none" style={styles.bubble} testID={testID ? `${testID}-bubble` : undefined}><Text variant="title" tone="onBrand">{letters[active]}</Text></View> : null}
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  box: { ...StyleSheet.absoluteFill, alignItems: 'flex-end', justifyContent: 'center' },
  bar: { width: WIDTH, maxHeight: '100%', flexShrink: 1 },
  row: { height: ROW, flexShrink: 1, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 11, lineHeight: 13 },
  bubble: { position: 'absolute', right: WIDTH + spacing.s16, width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent, boxShadow: shadows.low, minWidth: layout.touch },
}));
