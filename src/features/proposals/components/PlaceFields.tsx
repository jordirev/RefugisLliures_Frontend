import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Field, Row, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { LIMITS, type DraftErrors, type PlaceDraft } from '../refugeDraft';

interface PlaceFieldsProps {
  value: PlaceDraft;
  onChange: (change: Partial<PlaceDraft>) => void;
  errors: DraftErrors;
  approximate?: boolean;
  approximateAltitude?: boolean;
  marks?: Partial<Record<keyof PlaceDraft, 'check' | 'done'>>;
}

export function PlaceFields({ value, onChange, errors, approximate, approximateAltitude, marks }: PlaceFieldsProps) {
  const { t } = useTranslation();
  const text = (field: keyof PlaceDraft) => ({ value: value[field], onChangeText: (next: string) => onChange({ [field]: next }), error: errors[field], mark: marks?.[field], testID: `refuge-${field}` });
  return (
    <>
      <Row gap={spacing.s12} align="flex-start">
        <View style={styles.half}><Field label={t('newRefuge.town')} approximate={approximate} maxLength={LIMITS.place} {...text('region')} /></View>
        <View style={styles.half}><Field label={t('newRefuge.region')} approximate={approximate} maxLength={LIMITS.place} {...text('departement')} /></View>
      </Row>
      <Field label={t('newRefuge.altitude')} approximate={approximateAltitude} inputMode="numeric" maxLength={4} {...text('altitude')} />
    </>
  );
}

const styles = StyleSheet.create({ half: { flex: 1, minWidth: 0 } });
