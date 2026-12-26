import React from 'react';
import { Body, EmptyState, Header, Screen, Skeleton } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

export function MissingProposal({ title, isLoading }: { title: string; isLoading: boolean }) {
  const { t } = useTranslation();
  return (
    <Screen testID="missing-proposal">
      <Header title={title} />
      {isLoading ? <Body><Skeleton width="100%" height={90} rounded={20} /><Skeleton width="100%" height={150} rounded={20} /></Body> : <EmptyState icon={{ name: 'edit', tone: 'accent' }} title={t('propose.gone')} text="" />}
    </Screen>
  );
}
