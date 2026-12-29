import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Column, Field, Icon, Note, Press, Row, Rows, Text, spacing, themed, useColors, useThemed, type FieldProps } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { PlaceField } from '../../../models';
import { isChanged, LIMITS, type DraftErrors, type RefugeDraft } from '../refugeDraft';

interface PlaceCheckProps {
  original: RefugeDraft;
  draft: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  errors: DraftErrors;
  hasMoved: boolean;
  toCheck: readonly PlaceField[];
}

export function PlaceCheck({ original, draft, onChange, errors, hasMoved, toCheck }: PlaceCheckProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemed(sheet);
  const row = (field: PlaceField, label: string, input: Partial<FieldProps>) => {
    const changed = isChanged(original, draft, [field]);
    const mark = changed ? 'done' : hasMoved || toCheck.includes(field) ? 'check' : null;
    return (
      <View key={field} testID={mark ? `refuge-${field}-${mark}` : undefined} style={[styles.row, mark ? styles[mark] : null]}>
        <Field testID={`refuge-${field}`} label={label} value={draft[field]} onChangeText={(next) => onChange({ [field]: next })} error={errors[field]} {...input} />
        {changed ? (
          <Row>
            <Text variant="small" tone="soft" numberOfLines={2} style={styles.before}>{t('editRefugePage.before', { value: original[field].trim() || t('propose.empty') })}</Text>
            <Press testID={`refuge-${field}-restore`} accessibilityLabel={t('editRefugePage.restore', { name: label.toLowerCase() })} onPress={() => onChange({ [field]: original[field] })} style={styles.restore}>
              <Icon name="undo" size={20} color={colors.accentText} strokeWidth={2} />
            </Press>
          </Row>
        ) : null}
      </View>
    );
  };
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{t('propose.check.title')}</Text>
      <Note kind="warning" text={t(hasMoved ? 'propose.check.moved' : 'propose.check.text')} />
      <Card>
        <Rows inset={0}>
          {row('region', t('newRefuge.town'), { maxLength: LIMITS.place })}
          {row('departement', t('newRefuge.region'), { maxLength: LIMITS.place })}
          {row('altitude', t('newRefuge.altitude'), { inputMode: 'numeric', maxLength: 4 })}
        </Rows>
      </Card>
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  row: { paddingTop: spacing.s14, paddingBottom: spacing.s16, paddingHorizontal: spacing.s16 },
  check: { backgroundColor: colors.warningSoft },
  done: { backgroundColor: colors.surfaceAccent, paddingBottom: spacing.s4 },
  before: { flex: 1 },
  restore: { width: 48, minHeight: 48, marginRight: -spacing.s14, alignItems: 'center', justifyContent: 'center' },
}));
