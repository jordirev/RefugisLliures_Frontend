import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Field, Row, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { LIMITS, type DraftErrors, type DraftField, type RefugeDraft } from '../refugeDraft';
import { PlacesStepper } from './PlacesStepper';

interface DataFieldsProps {
  value: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  errors: DraftErrors;
  /** Municipi i regió són els del refugi veí, no els ha escrit ningú. */
  approximate?: boolean;
  approximateAltitude?: boolean;
}

/** Nom, municipi, regió, altitud i places: el pas «Dades» de tots els formularis d'un refugi. */
export function DataFields({ value, onChange, errors, approximate, approximateAltitude }: DataFieldsProps) {
  const { t } = useTranslation();
  const text = (field: DraftField) => ({ value: value[field] as string, onChangeText: (next: string) => onChange({ [field]: next }), error: errors[field], testID: `refuge-${field}` });
  return (
    <>
      <Field label={t('newRefuge.name')} maxLength={LIMITS.name} {...text('name')} />
      <Row gap={spacing.s12} align="flex-start">
        <View style={styles.half}><Field label={t('newRefuge.town')} approximate={approximate} maxLength={LIMITS.place} {...text('region')} /></View>
        <View style={styles.half}><Field label={t('newRefuge.region')} approximate={approximate} maxLength={LIMITS.place} {...text('departement')} /></View>
      </Row>
      <Field label={t('newRefuge.altitude')} approximate={approximateAltitude} inputMode="numeric" maxLength={4} {...text('altitude')} />
      <PlacesStepper value={value.places} onChange={(places) => onChange({ places })} />
    </>
  );
}

const styles = StyleSheet.create({ half: { flex: 1, minWidth: 0 } });
