import React from 'react';
import { Field } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { LIMITS, type DraftErrors, type RefugeDraft } from '../refugeDraft';
import { PlaceFields } from './PlaceFields';
import { PlacesStepper } from './PlacesStepper';

interface DataFieldsProps {
  value: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  errors: DraftErrors;
  approximate?: boolean;
  approximateAltitude?: boolean;
}

export function DataFields({ value, onChange, errors, approximate, approximateAltitude }: DataFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('newRefuge.name')} maxLength={LIMITS.name} value={value.name} onChangeText={(name) => onChange({ name })} error={errors.name} testID="refuge-name" />
      <PlaceFields value={value} onChange={onChange} errors={errors} approximate={approximate} approximateAltitude={approximateAltitude} />
      <PlacesStepper value={value.places} onChange={(places) => onChange({ places })} />
    </>
  );
}
