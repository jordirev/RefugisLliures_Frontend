import React from 'react';
import { Card, Column, Note, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { DraftErrors, PlaceDraft } from '../refugeDraft';
import { PlaceFields } from './PlaceFields';

interface PlaceCheckProps {
  value: PlaceDraft;
  onChange: (change: Partial<PlaceDraft>) => void;
  errors: DraftErrors;
  hasMoved: boolean;
  marks: React.ComponentProps<typeof PlaceFields>['marks'];
}

export function PlaceCheck({ hasMoved, ...props }: PlaceCheckProps) {
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{t('propose.check.title')}</Text>
      <Note kind="warning" text={t(hasMoved ? 'propose.check.moved' : 'propose.check.text')} />
      <Card padded><Column gap={spacing.s16}><PlaceFields {...props} /></Column></Card>
    </Column>
  );
}
