import React, { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from '../../hooks/useTranslation';
import { addMonths, daysInMonth, formatMonth, mondayIndex, toISODate, weekdayNames } from '../../utils/dates';
import { spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Press, Row, Text } from '../primitives';
import { Card } from './Card';
import { IconButton } from './IconButton';

/** Mida de la rodona d'un dia, i el que baixa dins de la seva fila. */
const DAY = 40;
const DAY_TOP = 2;

type Heat = 'none' | 'low' | 'high' | 'full';

/** Com de ple estarà el refugi segons la gent apuntada i les places que té. */
export function heatOf(people: number, places: number | null | undefined): Heat {
  if (!people) return 'none';
  if (!places) return 'low';
  if (people >= places) return 'full';
  return people <= places * 0.4 ? 'low' : 'high';
}

const heatSkinsOf = themed((colors) => ({
  none: { background: colors.transparent, text: colors.text },
  low: { background: colors.heatLow, text: colors.brandText },
  high: { background: colors.heatHigh, text: colors.brandText },
  full: { background: colors.warningSoft, text: colors.warning },
} as const));

interface DayMarkProps { day: number; people?: number; places?: number | null; selected?: boolean; today?: boolean; /** Entre el primer i l'últim dia triats: el fons és la franja de la setmana. */ between?: boolean; caption?: string | null; disabled?: boolean }

/** El mateix dia a tot arreu: a la setmana de la fitxa, al mes i a les reformes. */
export const DayMark = memo(function DayMark({ day, people = 0, places, selected, today, between, caption, disabled }: DayMarkProps) {
  const colors = useColors();
  const skins = useThemed(heatSkinsOf);
  const styles = useThemed(sheet);
  const heat = heatOf(people, places);
  const skin = selected ? { background: colors.accent, text: colors.textOnBrand } : between ? { background: colors.transparent, text: colors.brandText } : skins[heat];
  const ring = today && !selected ? { borderWidth: 2, borderColor: colors.accent } : heat === 'full' && !selected ? { borderWidth: 1.5, borderColor: colors.warning } : null;
  return (
    <>
      <View style={styles.dayRow}>
        {/* `key`: si un fons transparent agafa color, Android hi perd les puntes rodones i el dia surt quadrat */}
        <View key={skin.background} style={[styles.day, { backgroundColor: skin.background }, ring]}>
          <Text weight={people || selected || today ? 'bold' : 'medium'} color={disabled ? colors.border : skin.text} numeric maxFontSizeMultiplier={1.2}>{day}</Text>
        </View>
      </View>
      {caption !== undefined && caption !== null ? (
        <Text variant="caption" weight={people ? 'semibold' : 'regular'} color={heat === 'full' ? colors.warning : people ? colors.brandText : colors.textSoft} numeric numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.caption}>{caption}</Text>
      ) : null}
    </>
  );
});

function Legend() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const items = [[colors.heatLow, colors.heatLow, 'low'], [colors.heatHigh, colors.heatHigh, 'high'], [colors.warningSoft, colors.warning, 'full']] as const;
  return (
    <Row gap={spacing.s14} wrap style={styles.legend}>
      {items.map(([background, borderColor, key]) => (
        <Row key={key} gap={spacing.s6}>
          <View style={[styles.legendDot, { backgroundColor: background, borderColor }]} />
          <Text variant="caption" tone="soft">{t(`ds.heat.${key}`)}</Text>
        </Row>
      ))}
    </Row>
  );
}

export interface CalendarProps {
  /** Dates triades, en format AAAA-MM-DD. Amb dues, es marquen la primera i l'última, i una franja més clara les uneix. */
  selected: readonly string[];
  onSelect: (date: string) => void;
  /** Gent apuntada per dia. Si hi és, cada dia diu quants en van i surt la llegenda. */
  occupancy?: Readonly<Record<string, number>>;
  places?: number | null;
  minDate?: string;
  maxDate?: string;
  initialMonth?: string;
}

export function Calendar({ selected, onSelect, occupancy, places, minDate, maxDate, initialMonth }: CalendarProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const today = toISODate(new Date());
  const [month, setMonth] = useState(() => (initialMonth ?? selected[0] ?? minDate ?? today).slice(0, 7));
  const [year, monthNumber] = month.split('-').map(Number);
  const weekdays = useMemo(() => weekdayNames(i18n.language), [i18n.language]);
  const offset = mondayIndex(year, monthNumber - 1, 1);
  const total = daysInMonth(year, monthNumber - 1);
  const first = selected[0];
  const last = selected[selected.length - 1];
  const weeks = Math.ceil((offset + total) / 7);
  const canGoBack = !minDate || month > minDate.slice(0, 7);
  const canGoForward = !maxDate || month < maxDate.slice(0, 7);

  const dateOf = (index: number) => {
    const day = index - offset + 1;
    return day < 1 || day > total ? null : `${month}-${String(day).padStart(2, '0')}`;
  };
  /** De la primera a l'última data, la part que cau en aquesta setmana: una sola franja, que surt de mig dia triat i hi acaba. */
  const band = (week: number) => {
    const days = Array.from({ length: 7 }, (_, column) => ({ column, date: dateOf(week * 7 + column) })).filter(({ date }) => date && date >= first && date <= last);
    if (!days.length || first === last) return null;
    const from = days[0];
    const to = days[days.length - 1];
    const starts = from.date === first;
    const ends = to.date === last;
    // Si aquí només hi ha un dels dies triats, la seva rodona ja ho diu
    if (from === to && (starts || ends)) return null;
    const part = (columns: number) => `${(columns / 7) * 100}%` as const;
    return <View testID="calendar-band" pointerEvents="none" style={[styles.band, { left: part(from.column + (starts ? 0.5 : 0)), right: part(6 - to.column + (ends ? 0.5 : 0)) }, starts ? null : styles.bandStart, ends ? null : styles.bandEnd]} />;
  };

  const cell = (index: number) => {
    const date = dateOf(index);
    if (!date) return <View key={index} style={styles.cell} />;
    const day = index - offset + 1;
    const isSelected = date === first || date === last;
    const between = date > first && date < last;
    const people = occupancy?.[date] ?? 0;
    const disabled = (!!minDate && date < minDate) || (!!maxDate && date > maxDate);
    const caption = occupancy ? (people ? (places ? `${people}/${places}` : String(people)) : ' ') : null;
    return (
      <Press key={index} testID={`day-${date}`} disabled={disabled} onPress={() => onSelect(date)} accessibilityLabel={`${day}${people ? `, ${t('ds.peopleGoing', { count: people })}` : ''}`} accessibilityState={{ selected: isSelected || between, disabled }} style={[styles.cell, { minHeight: occupancy ? 62 : 44 }]}>
        <DayMark day={day} people={people} places={places} selected={isSelected} today={date === today} between={between} caption={caption} disabled={disabled} />
      </Press>
    );
  };

  return (
    <Card style={[styles.calendar, occupancy ? null : styles.calendarPlain]}>
      <Row gap={spacing.s4}>
        <Text variant="card" style={styles.month}>{formatMonth(year, monthNumber - 1, i18n.language)}</Text>
        <IconButton icon="chevronLeft" label={t('ds.previousMonth')} iconSize={20} color={colors.accentText} disabled={!canGoBack} onPress={() => setMonth(addMonths(month, -1))} testID="calendar-previous" />
        <IconButton icon="chevronRight" label={t('ds.nextMonth')} iconSize={20} color={colors.accentText} disabled={!canGoForward} onPress={() => setMonth(addMonths(month, 1))} testID="calendar-next" />
      </Row>
      <Row>
        {weekdays.map((name) => <Text key={name} variant="caption" weight="medium" tone="soft" align="center" style={styles.weekday} maxFontSizeMultiplier={1.1}>{name}</Text>)}
      </Row>
      <Column gap={spacing.s2}>
        {Array.from({ length: weeks }, (_, week) => <View key={week} style={styles.weekRow}>{band(week)}{Array.from({ length: 7 }, (_, d) => cell(week * 7 + d))}</View>)}
      </Column>
      {occupancy ? <Legend /> : null}
    </Card>
  );
}

export interface WeekDay { date: string; people: number }

/** La setmana és un sol botó: es toqui on es toqui, obre el calendari. */
export function WeekStrip({ days, places, onPress, accessibilityLabel }: { days: readonly WeekDay[]; places?: number | null; onPress: () => void; accessibilityLabel: string }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const today = toISODate(new Date());
  const weekdays = weekdayNames(i18n.language);
  return (
    <Press testID="week-strip" onPress={onPress} accessibilityLabel={accessibilityLabel} style={styles.week}>
      {days.map(({ date, people }, index) => (
        <View key={date} style={styles.weekDay}>
          <Text variant="caption" weight={date === today ? 'semibold' : 'regular'} tone={date === today ? 'accent' : 'soft'} maxFontSizeMultiplier={1.1}>{weekdays[index]}</Text>
          <DayMark day={Number(date.slice(8))} people={people} places={places} today={date === today} caption={people ? (places ? `${people}/${places}` : String(people)) : t('ds.nobody')} />
        </View>
      ))}
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  calendar: { paddingTop: spacing.s8, paddingHorizontal: spacing.s8 },
  calendarPlain: { paddingBottom: spacing.s12 },
  month: { flex: 1, paddingLeft: spacing.s8 },
  weekday: { flex: 1, paddingBottom: spacing.s6 },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.s6, paddingTop: DAY_TOP },
  weekRow: { flexDirection: 'row', alignItems: 'flex-start' },
  band: { position: 'absolute', top: DAY_TOP, height: DAY, backgroundColor: colors.heatLow },
  bandStart: { borderTopLeftRadius: DAY / 2, borderBottomLeftRadius: DAY / 2 },
  bandEnd: { borderTopRightRadius: DAY / 2, borderBottomRightRadius: DAY / 2 },
  dayRow: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  day: { width: DAY, height: DAY, maxWidth: '100%', borderRadius: DAY / 2, alignItems: 'center', justifyContent: 'center' },
  caption: { lineHeight: 14 },
  legend: { marginTop: spacing.s6, paddingVertical: spacing.s12, paddingHorizontal: spacing.s8, borderTopWidth: 1, borderTopColor: colors.line },
  legendDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  week: { flexDirection: 'row', gap: spacing.s2, paddingTop: spacing.s14, paddingHorizontal: spacing.s8, paddingBottom: spacing.s12, borderRadius: 20, backgroundColor: colors.surface },
  weekDay: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.s6 },
}));
