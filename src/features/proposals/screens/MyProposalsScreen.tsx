import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Footer, Header, Screen } from '../../../design-system';
import { useMyProposals } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { UnsentCards } from '../../shared/UnsentCards';
import { useHiddenIds } from '../../shared/useUndoableRemoval';
import { useUnsent } from '../../shared/useUnsent';
import { ProposalList } from '../components/ProposalList';

export function MyProposalsScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { data, ...query } = useMyProposals();
  const hidden = useHiddenIds();
  const pending = useUnsent((job) => job.kind === 'refuge' || job.kind === 'correction');
  return (
    <Screen testID="my-proposals">
      <Header title={t('propose.mine')} />
      <ProposalList aboveFooter waiting={pending.length ? <UnsentCards items={pending} /> : null} query={{ ...query, data: data?.filter(({ id }) => !hidden.has(id)) }} initialFilter="all" empty={{ title: t('propose.emptyTitle'), text: t('propose.emptyText') }} onOpen={(id) => navigation.navigate('Proposal', { id })} />
      <Footer vertical><Button testID="new-refuge" icon="plus" label={t('propose.new')} onPress={() => navigation.navigate('RefugeForm')} /></Footer>
    </Screen>
  );
}
