import React from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Caret, Column, Fold, Icon, Press, Text, spacing, themed, useColors, useRevealOnOpen, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

interface CorrectionRowProps {
  testID: string;
  label: string;
  value: string;
  /** Valor d'abans, si s'ha canviat. */
  before: string | null;
  open: boolean;
  onToggle: () => void;
  onRestore: () => void;
  children: React.ReactNode;
}

/** Una dada del refugi. En tocar-la s'obre l'editor a sota; si s'ha canviat, es pot recuperar. */
export function CorrectionRow({ testID, label, value, before, open, onToggle, onRestore, children }: CorrectionRowProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const row = useRevealOnOpen(open);
  const changed = before !== null;
  return (
    <View ref={row} collapsable={false} style={changed ? styles.changed : null}>
      <View style={styles.row}>
        <Press testID={testID} feedback="fade" accessibilityLabel={`${label}: ${value}`} accessibilityState={{ expanded: open }} onPress={() => { Keyboard.dismiss(); onToggle(); }} style={styles.main}>
          <Column flex={1} gap={1}>
            <Text variant="small" tone="soft">{label}</Text>
            <Text weight={changed ? 'semibold' : 'medium'} tone={changed ? 'brand' : 'default'} numberOfLines={2}>{value}</Text>
            {changed ? <Text variant="small" tone="soft" numberOfLines={2}>{t('editRefugePage.before', { value: before })}</Text> : null}
          </Column>
          {changed ? null : <Caret open={open} color={colors.border} />}
        </Press>
        {changed ? (
          <Press testID={`${testID}-restore`} accessibilityLabel={t('editRefugePage.restore', { name: label.toLowerCase() })} onPress={onRestore} style={styles.restore}>
            <Icon name="undo" size={20} color={colors.accentText} strokeWidth={2} />
          </Press>
        ) : null}
      </View>
      <Fold open={open}><View style={styles.editor}>{children}</View></Fold>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  changed: { backgroundColor: colors.surfaceAccent },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingVertical: spacing.s10, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
  restore: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  editor: { gap: spacing.s12, paddingTop: spacing.s4, paddingHorizontal: spacing.s16, paddingBottom: spacing.s16 },
}));
