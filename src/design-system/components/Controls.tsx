import React, { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Image, type ImageSource } from 'expo-image';
import { useTranslation } from '../../hooks/useTranslation';
import { breakpoints, duration, easeInOut, layout, radius, shadows, spacing, type ConditionLevel } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Press, Row, Text, type IconName } from '../primitives';
import { SlidingPiece } from './SlidingPiece';
import { ConditionMark } from './Labels';
import { CheckBadge } from './Feedback';

const SEGMENT_INSET = 3;
export function SegmentedControl<T extends string>({ options, value, onChange, testID }: { options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; testID?: string }) {
  const styles = useThemed(sheet);
  return (
    <View style={styles.segment} accessibilityRole="tablist" testID={testID}>
      <SlidingPiece index={options.findIndex((option) => option.value === value)} count={options.length} gap={spacing.s2} inset={SEGMENT_INSET} style={styles.segmentActive} />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Press key={option.value} testID={testID ? `${testID}-${option.value}` : undefined} feedback="none" accessibilityRole="tab" accessibilityLabel={option.label} accessibilityState={{ selected: active }} onPress={() => onChange(option.value)} style={styles.segmentItem}>
            <Text variant="small" weight="semibold" tone={active ? 'default' : 'soft'} align="center" numberOfLines={1}>{option.label}</Text>
          </Press>
        );
      })}
    </View>
  );
}

/** Seccions d'una fitxa, amb la línia a sota de l'activa. Canvien a l'instant. */
export function SectionTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  const styles = useThemed(sheet);
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <Press key={tab.value} testID={`section-${tab.value}`} feedback="none" accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: active }} onPress={() => onChange(tab.value)} style={styles.tab}>
              <Text weight={active ? 'bold' : 'medium'} tone={active ? 'accent' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.15}>{tab.label}</Text>
              {active ? <View style={styles.tabLine} /> : null}
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export function Chip({ label, selected = false, icon, onPress, testID }: { label: string; selected?: boolean; icon?: IconName; onPress?: () => void; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const color = selected ? colors.textOnBrand : colors.text;
  return (
    <Press testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected }} style={[styles.chip, selected ? styles.chipOn : null]}>
      {icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text variant="small" weight="semibold" color={color} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

/** Tria amb la imatge del tipus de refugi. */
export function ImageChip({ label, image, selected, onPress, testID }: { label: string; image: ImageSource | number; selected: boolean; onPress: () => void; testID?: string }) {
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected }} style={[styles.imageChip, selected ? styles.chipOn : null]}>
      <Image source={image} style={styles.imageChipImage} contentFit="cover" />
      <Text variant="small" weight="semibold" tone={selected ? 'onBrand' : 'default'}>{label}</Text>
    </Press>
  );
}

/** Filtre actiu. Tocar-lo el treu, i els altres ocupen el lloc. */
export function FilterPill({ label, onRemove }: { label: string; onRemove: () => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(duration.color)} exiting={reduced ? undefined : FadeOut.duration(duration.press)} layout={reduced ? undefined : LinearTransition.duration(duration.pill)}>
      <Press onPress={onRemove} accessibilityLabel={t('ds.removeFilter', { name: label })} style={styles.pill}>
        <Text variant="small" weight="semibold" tone="brand" numberOfLines={1}>{label}</Text>
        <Icon name="close" size={16} color={colors.textSoft} strokeWidth={2} />
      </Press>
    </Animated.View>
  );
}

export function RadioMark({ selected }: { selected: boolean }) {
  const styles = useThemed(sheet);
  return <View style={[styles.radio, selected ? styles.radioOn : null]} />;
}

export function RadioRow({ title, subtitle, selected, onPress, testID }: { title: string; subtitle?: string; selected: boolean; onPress: () => void; testID?: string }) {
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} feedback="fade" accessibilityRole="radio" accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.radioRow, subtitle ? styles.radioRowTall : null]}>
      <RadioMark selected={selected} />
      <Column flex={1} gap={1}>
        <Text weight={selected || subtitle ? 'semibold' : 'regular'}>{title}</Text>
        {subtitle ? <Text variant="small" tone="soft">{subtitle}</Text> : null}
      </Column>
    </Press>
  );
}

/** Fila que es marca, com «Visitat». En marcar-la, la rodona s'omple. */
export function CheckRow({ title, subtitle, checked, onToggle, icon, testID }: { title: string; subtitle?: string; checked: boolean; onToggle: () => void; icon?: { name: IconName; color: string }; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} accessibilityRole="checkbox" accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} accessibilityState={{ checked }} onPress={onToggle} style={[styles.checkRow, checked ? styles.selected : styles.unselected]}>
      {icon ? <Icon name={icon.name} size={26} color={icon.color} /> : checked ? <CheckBadge size={30} /> : <View style={styles.checkEmpty} />}
      <Column flex={1} gap={1}>
        <Text weight="semibold" tone={checked ? 'brand' : 'default'}>{title}</Text>
        {subtitle ? <Text variant="small" tone="soft">{subtitle}</Text> : null}
      </Column>
      {icon && checked ? <Icon name="check" size={20} color={colors.accentText} strokeWidth={2.4} /> : null}
    </Press>
  );
}

/** Els quatre estats d'un refugi, amb dibuix, color i nom. Amb una llista se'n poden marcar uns quants. */
export function ConditionPicker({ value, onChange }: { value: ConditionLevel | null | readonly ConditionLevel[]; onChange: (value: ConditionLevel) => void }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <Row gap={spacing.s8} align="stretch">
      {([0, 1, 2, 3] as const).map((level) => {
        const selected = Array.isArray(value) ? value.includes(level) : value === level;
        return (
          <Press key={level} testID={`condition-${level}`} accessibilityRole={Array.isArray(value) ? 'checkbox' : 'radio'} accessibilityLabel={t(`conditions.${level}`)} accessibilityState={{ checked: selected }} onPress={() => onChange(level)} style={[styles.condition, selected ? styles.selected : styles.unselected]}>
            <ConditionMark level={level} size={30} />
            <Text variant={width < breakpoints.compact ? 'caption' : 'small'} weight="semibold" tone={selected ? 'brand' : 'default'} align="center" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{t(`conditions.${level}`)}</Text>
          </Press>
        );
      })}
    </Row>
  );
}

/** Quadrícula que perd una columna a les pantalles estretes i en guanya a les tauletes. */
export function Grid({ columns, gap = spacing.s8, children, style }: { columns: number; gap?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemed(sheet);
  const { width } = useWindowDimensions();
  const count = width < breakpoints.compact && columns > 2 ? columns - 1 : columns;
  const items = React.Children.toArray(children);
  const rows = Array.from({ length: Math.ceil(items.length / count) }, (_, row) => items.slice(row * count, row * count + count));
  return (
    <View style={[{ gap }, style]}>
      {rows.map((row, index) => (
        <View key={index} style={[styles.gridRow, { gap }]}>
          {row.map((item, column) => <View key={(item as any).key ?? column} style={styles.gridCell}>{item}</View>)}
          {Array.from({ length: count - row.length }, (_, column) => <View key={`empty-${column}`} style={styles.gridCell} />)}
        </View>
      ))}
    </View>
  );
}

export function ToggleTile({ label, icon, selected, onPress, testID }: { label: string; icon: IconName; selected: boolean; onPress: () => void; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.tile, selected ? styles.tileOn : styles.unselected]}>
      <Icon name={icon} size={28} strokeWidth={1.6} color={selected ? colors.textOnBrand : colors.accentText} />
      <Text variant="small" weight="semibold" tone={selected ? 'onBrand' : 'default'} align="center" style={styles.tileLabel} maxFontSizeMultiplier={1.2}>{label}</Text>
    </Press>
  );
}

interface StepperProps { value: number; min?: number; max: number; onChange: (value: number) => void; decreaseLabel: string; increaseLabel: string; format?: (value: number) => string }

const HOLD_DELAY_MS = 350;
const HOLD_STEP_MS = 110;

/** Comptador amb menys i més. Mantenint el dit a sobre, el número avança sol. */
export function Stepper({ value, min = 1, max, onChange, decreaseLabel, increaseLabel, format = String }: StepperProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const latest = useRef({ value, onChange });
  useEffect(() => { latest.current = { value, onChange }; });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const release = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => release, []);
  const hold = (change: 1 | -1) => {
    release();
    timer.current = setInterval(() => {
      const next = latest.current.value + change;
      if (next < min || next > max) release();
      else latest.current.onChange(next);
    }, HOLD_STEP_MS);
  };
  const side = (icon: IconName, label: string, change: 1 | -1, disabled: boolean, testID: string) => (
    <Press testID={testID} accessibilityLabel={label} disabled={disabled} onPress={() => onChange(value + change)} delayLongPress={HOLD_DELAY_MS} onLongPress={() => hold(change)} onPressOut={release} style={[styles.stepper, disabled ? styles.dim : null]}>
      <Icon name={icon} size={20} color={colors.brandText} strokeWidth={2.2} />
    </Press>
  );
  return (
    <Row gap={spacing.s10}>
      {side('minus', decreaseLabel, -1, value <= min, 'stepper-minus')}
      <Text variant="section" align="center" numeric style={styles.stepperValue} testID="stepper-value" accessibilityLiveRegion="polite">{format(value)}</Text>
      {side('plus', increaseLabel, 1, value >= max, 'stepper-plus')}
    </Row>
  );
}

export interface StepItem { label: string; onPress?: () => void }

/** Passos d'un procés: un tram per pas. L'actual s'omple d'esquerra a dreta i els fets es tornen a obrir. */
export function Steps({ steps, current, style }: { steps: readonly StepItem[]; current: number; style?: StyleProp<ViewStyle> }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.steps, style]} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: steps.length, now: current + 1, text: steps[current]?.label }}>
      {steps.map((step, index) => {
        const isDone = index < current;
        const isCurrent = index === current;
        const content = (
          <>
            <View style={styles.stepTrack}>
              {index <= current ? <Animated.View key={isCurrent ? `current-${current}` : 'done'} style={[styles.stepFill, isCurrent && !reduced ? motion.stepMotion : null]} /> : null}
            </View>
            <Text variant="caption" weight={isCurrent ? 'bold' : 'medium'} tone={isCurrent ? 'default' : isDone ? 'accent' : 'soft'} align="center" numberOfLines={1} maxFontSizeMultiplier={1.15} style={width < breakpoints.compact ? styles.stepCompact : null}>{step.label}</Text>
          </>
        );
        return isDone && step.onPress ? (
          <Press key={step.label} feedback="fade" onPress={step.onPress} accessibilityLabel={t('ds.backToStep', { step: index + 1, name: step.label })} style={styles.step}>{content}</Press>
        ) : (
          <View key={step.label} style={styles.step}>{content}</View>
        );
      })}
    </View>
  );
}

// Animacions CSS de Reanimated: van a part perquè StyleSheet només valida estils normals
const motion = {
  stepMotion: { animationName: { from: { transform: [{ translateX: '-101%' }] } }, animationDuration: duration.step, animationDelay: duration.stepDelay, animationTimingFunction: easeInOut, animationFillMode: 'backwards' },
} as any;

const sheet = themed((colors) => StyleSheet.create({
  stepCompact: { fontSize: 11 },
  segment: { flexDirection: 'row', gap: spacing.s2, padding: SEGMENT_INSET, borderRadius: radius.pill, backgroundColor: colors.segment },
  segmentItem: { flex: 1, minHeight: layout.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: spacing.s8 },
  segmentActive: { borderRadius: radius.pill, backgroundColor: colors.segmentActive, boxShadow: shadows.low },
  tabs: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tabsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: layout.gutter, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', gap: spacing.s4 },
  tab: { minHeight: 48, justifyContent: 'center', flexShrink: 1 },
  tabLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.accent },
  chip: { minHeight: layout.touch, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  imageChip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4, paddingLeft: 5, paddingRight: 15, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  imageChipImage: { width: 38, height: 38, borderRadius: 19 },
  pill: { minHeight: layout.touch, flexDirection: 'row', alignItems: 'center', gap: spacing.s6, paddingLeft: 15, paddingRight: spacing.s12, borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.low },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.border },
  radioOn: { borderWidth: 7, borderColor: colors.accent, backgroundColor: colors.surface },
  radioRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s6, paddingHorizontal: spacing.s16 },
  radioRowTall: { minHeight: 64, paddingVertical: spacing.s8 },
  selected: { backgroundColor: colors.surfaceAccent, borderWidth: 2, borderColor: colors.accent },
  unselected: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, margin: 0 },
  checkRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s12, paddingHorizontal: spacing.s16, borderRadius: radius.card },
  checkEmpty: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.border },
  condition: { flex: 1, minWidth: 0, minHeight: 82, alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: spacing.s8, paddingHorizontal: 2, borderRadius: radius.tile },
  gridRow: { flexDirection: 'row' },
  gridCell: { flex: 1, minWidth: 0 },
  tile: { flexGrow: 1, minHeight: 88, alignItems: 'center', justifyContent: 'center', gap: spacing.s8, paddingVertical: spacing.s10, paddingHorizontal: spacing.s6, borderRadius: radius.card },
  tileOn: { backgroundColor: colors.accent, borderWidth: 1, borderColor: colors.accent },
  tileLabel: { lineHeight: 17 },
  stepper: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surfaceAccent },
  stepperValue: { minWidth: 28 },
  dim: { opacity: 0.4 },
  steps: { flexDirection: 'row', gap: spacing.s6, paddingHorizontal: layout.gutter, paddingTop: spacing.s2, paddingBottom: spacing.s8, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  step: { flex: 1, minWidth: 0, minHeight: layout.touch, justifyContent: 'center', gap: spacing.s6 },
  stepTrack: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  stepFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
}));
