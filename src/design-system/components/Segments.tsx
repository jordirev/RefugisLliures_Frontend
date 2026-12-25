import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { layout, radius, shadows, spacing } from '../tokens';
import { themed, useThemed } from '../theme';
import { Press, Text } from '../primitives';
import { between } from './pageFollow';
import { SlidingPiece } from './SlidingPiece';

interface Option<T extends string> { value: T; label: string }

interface SegmentedControlProps<T extends string> {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** La mateixa que té el `SwipePages` de sota (`usePagePosition`): la peça va amb el dit. */
  position?: SharedValue<number>;
  /** Cada opció porta `<testID>-<valor>`. */
  testID?: string;
}

const INSET = 3;
const GAP = spacing.s2;
const PAD = spacing.s12;

/**
 * Pastilles d'opcions, totes igual d'amples. Si no hi caben, sobresurten per la dreta
 * i la fila es desplaça sola fins a l'opció triada.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, position, testID }: SegmentedControlProps<T>) {
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  const row = useRef<ScrollViewInstance>(null);
  const [visible, setVisible] = useState(0);
  const [widest, setWidest] = useState(0);
  const count = options.length;
  const index = options.findIndex((option) => option.value === value);
  const item = Math.max((visible - 2 * INSET - GAP * (count - 1)) / count, widest + 2 * PAD);
  const content = 2 * INSET + GAP * (count - 1) + item * count;
  // Les opcions i la peça agafen la mateixa mida d'aquí: si cadascú es mesurava, el nom no quedava al mig
  const measured = visible > 0 && widest > 0;
  const overflows = measured && content > visible + 1;
  useEffect(() => {
    if (!overflows) return;
    const centred = INSET + index * (item + GAP) + item / 2 - visible / 2;
    row.current?.scrollTo({ x: Math.max(0, Math.min(centred, content - visible)), animated: !reduced });
  }, [overflows, index, item, visible, content, reduced]);
  return (
    <View style={styles.segment} accessibilityRole="tablist" testID={testID} onLayout={(event) => setVisible(event.nativeEvent.layout.width)}>
      {/* L'etiqueta més llarga, sencera, diu quant ha de fer cada opció */}
      <View testID={testID ? `${testID}-measure` : undefined} style={styles.measure} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={(event) => setWidest(event.nativeEvent.layout.width)}>
        {options.map((option) => <Text key={option.value} variant="small" weight="semibold" numberOfLines={1}>{option.label}</Text>)}
      </View>
      <ScrollView ref={row} horizontal scrollEnabled={overflows} bounces={false} keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, measured ? { width: content } : null]}>
        {measured ? <SlidingPiece index={index} count={count} gap={GAP} inset={INSET} item={item} position={position} style={styles.active} /> : null}
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Press key={option.value} testID={testID ? `${testID}-${option.value}` : undefined} feedback="none" accessibilityRole="tab" accessibilityLabel={option.label} accessibilityState={{ selected: active }} onPress={() => onChange(option.value)} style={[styles.item, measured ? { width: item } : styles.shared]}>
              <Text variant="small" weight="semibold" tone={active ? 'default' : 'soft'} align="center" numberOfLines={1}>{option.label}</Text>
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}

interface Place { x: number; width: number }
/** Amplada de la ratlla abans d'estirar-la. Molt petita, l'arrodoniment a píxels es notaria en fer-la gran. */
const UNIT = 100;

/** La ratlla de la secció activa, que passa d'una pestanya a l'altra amb el dit. Les pestanyes no són iguals: també canvia d'amplada. */
function TabLine({ places, position }: { places: readonly Place[]; position: SharedValue<number> }) {
  const styles = useThemed(sheet);
  const centers = places.map(({ x, width }) => x + width / 2);
  const widths = places.map(({ width }) => width);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: between(centers, position.value) - UNIT / 2 }, { scaleX: between(widths, position.value) / UNIT }] as const }));
  return <Animated.View style={[styles.line, styles.unit, moving]} />;
}

/** Seccions d'una fitxa, amb la ratlla a sota de l'activa. */
export function SectionTabs<T extends string>({ tabs, value, onChange, position }: { tabs: readonly Option<T>[]; value: T; onChange: (value: T) => void; position?: SharedValue<number> }) {
  const styles = useThemed(sheet);
  const [places, setPlaces] = useState<Partial<Record<T, Place>>>({});
  const known = tabs.map((tab) => places[tab.value]);
  const follows = position && known.every((place): place is Place => !!place);
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <View key={tab.value} style={styles.tab} onLayout={({ nativeEvent: { layout: { x, width } } }) => setPlaces((current) => ({ ...current, [tab.value]: { x, width } }))}>
              <Press testID={`section-${tab.value}`} feedback="none" accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: active }} onPress={() => onChange(tab.value)} style={styles.tabPress}>
                <Text weight={active ? 'bold' : 'medium'} tone={active ? 'accent' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.15}>{tab.label}</Text>
                {active && !follows ? <View style={[styles.line, styles.whole]} /> : null}
              </Press>
            </View>
          );
        })}
        {follows ? <TabLine places={known as Place[]} position={position} /> : null}
      </View>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  segment: { borderRadius: radius.pill, backgroundColor: colors.segment, overflow: 'hidden' },
  row: { minWidth: '100%', gap: GAP, padding: INSET },
  item: { minHeight: layout.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: spacing.s8 },
  // Mai alhora que una `width`: al mòbil, `flex: 1` la deixa a zero encara que es digui `flexBasis: 'auto'`
  shared: { flex: 1 },
  active: { borderRadius: radius.pill, backgroundColor: colors.segmentActive, boxShadow: shadows.low },
  measure: { position: 'absolute', opacity: 0, alignItems: 'flex-start' },
  tabs: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tabsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: layout.gutter, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', gap: spacing.s4 },
  tab: { flexShrink: 1 },
  tabPress: { minHeight: 48, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.accent },
  whole: { right: 0 },
  // S'estira amb `scaleX`: sense puntes rodones no es deforma
  unit: { width: UNIT, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
}));
