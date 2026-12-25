import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Footer, Header, Screen } from '../../../design-system';
import { useMyProposals } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { ProposalList } from '../components/ProposalList';

export function MyProposalsScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const query = useMyProposals();
  return (
    <Screen testID="my-proposals">
      <Header title={t('propose.mine')} />
      <ProposalList aboveFooter query={query} initialFilter="all" empty={{ title: t('propose.emptyTitle'), text: t('propose.emptyText') }} onOpen={(id) => navigation.navigate('Proposal', { id })} />
      <Footer vertical><Button testID="new-refuge" icon="plus" label={t('propose.new')} onPress={() => navigation.navigate('RefugeForm')} /></Footer>
    </Screen>
  );
}
