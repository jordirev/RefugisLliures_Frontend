import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, radius, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { dayOfMonth, formatShortMonth } from '../../../utils/dates';
import { lengthOf } from '../renovationView';

export function DateBlock({ renovation, onPhoto = false }: { renovation: { ini_date: string; fin_date: string }; onPhoto?: boolean }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  return (
    <View style={[styles.block, onPhoto && styles.onPhoto]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text variant="display" accessibilityRole="text" numeric tone="brand" maxFontSizeMultiplier={1.1} style={styles.day}>{dayOfMonth(renovation.ini_date)}</Text>
      <Text variant="small" weight="semibold" tone="brand" maxFontSizeMultiplier={1.1} style={styles.line}>{formatShortMonth(renovation.ini_date, i18n.language)}</Text>
      <Text variant="caption" tone="soft" maxFontSizeMultiplier={1.1} style={styles.line}>{t('reform.days', { count: lengthOf(renovation) })}</Text>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  block: { width: 68, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', gap: 1, paddingTop: 8, paddingBottom: 7, borderRadius: radius.field, backgroundColor: colors.surfaceAccent },
  onPhoto: { backgroundColor: colors.surface },
  day: { fontSize: 28, lineHeight: 30 },
  line: { lineHeight: 17 },
}));
