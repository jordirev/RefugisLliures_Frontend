import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Header, Screen } from '../../../design-system';
import { useProposals } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { ProposalList } from '../components/ProposalList';

export function ManageProposalsScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const query = useProposals();
  return (
    <Screen testID="manage-proposals">
      <Header title={t('propose.manage')} subtitle={t('propose.admin')} />
      <ProposalList query={query} withAuthor initialFilter="pending" empty={{ title: t('propose.adminEmptyTitle'), text: t('propose.adminEmptyText') }} onOpen={(id) => navigation.navigate('Proposal', { id, review: true })} />
    </Screen>
  );
}
