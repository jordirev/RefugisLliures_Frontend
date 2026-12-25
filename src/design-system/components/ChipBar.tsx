import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { layout, spacing } from '../tokens';
import { Chip } from './Controls';

interface ChipBarProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Cada opció porta `<testID>-<valor>`. */
  testID: string;
}

/** Filtres en una sola línia. La barra es desplaça fins a l'opció triada, i així també es veuen les del costat. */
export function ChipBar<T extends string>({ options, value, onChange, testID }: ChipBarProps<T>) {
  const reduced = useReducedMotion();
  const bar = useRef<ScrollViewInstance>(null);
  const places = useRef<Partial<Record<T, { x: number; width: number }>>>({});
  const size = useRef({ visible: 0, content: 0 });
  useEffect(() => {
    const place = places.current[value];
    if (!place) return;
    const { visible, content } = size.current;
    const centred = place.x + place.width / 2 - visible / 2;
    bar.current?.scrollTo({ x: Math.max(0, Math.min(centred, content - visible)), animated: !reduced });
  }, [reduced, value]);
  return (
    <ScrollView
      ref={bar}
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => { size.current.visible = event.nativeEvent.layout.width; }}
      onContentSizeChange={(width) => { size.current.content = width; }}
      style={styles.bar}
      contentContainerStyle={styles.row}
    >
      {options.map((option) => (
        <View key={option.value} onLayout={(event) => { places.current[option.value] = event.nativeEvent.layout; }}>
          <Chip testID={`${testID}-${option.value}`} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  row: { gap: spacing.s8, paddingTop: spacing.s4, paddingHorizontal: layout.gutter, paddingBottom: spacing.s10 },
});
