import React from 'react';
import { Button, Column, Note, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { PossibleDuplicate } from '../../../repositories';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';

export function DuplicateNotes({ duplicates }: { duplicates: readonly PossibleDuplicate[] }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  return duplicates.map(({ id, name, distance_m }) => (
    <Column key={id} gap={spacing.s8}>
      <Note kind="error" text={t('newRefuge.duplicate', { name, distance: Math.round(distance_m) })} />
      <Button testID={`duplicate-${id}`} kind="secondary" label={t('newRefuge.openDuplicate', { name })} onPress={() => navigation.navigate('Refuge', { id })} />
    </Column>
  ));
}
