import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Footer, Header, Screen, useSnackbar } from '../../../design-system';
import { useMyProposals } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { discard } from '../../shared/outbox';
import { ProposalList } from '../components/ProposalList';
import { QueuedRefugeCard } from '../components/QueuedRefugeCard';
import { useQueuedRefuges } from '../useQueuedRefuges';

export function MyProposalsScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const query = useMyProposals();
  const { show } = useSnackbar();
  const queued = useQueuedRefuges();
  const remove = async (id: string) => {
    const restore = await discard(id);
    show(t('propose.queue.discarded'), () => void restore());
  };
  return (
    <Screen testID="my-proposals">
      <Header title={t('propose.mine')} />
      <ProposalList aboveFooter waiting={queued.length ? queued.map((item) => <QueuedRefugeCard key={item.id} item={item} onReview={() => navigation.navigate('RefugeForm', { step: '5', queued: item.id })} onDiscard={() => void remove(item.id)} />) : null} query={query} initialFilter="all" empty={{ title: t('propose.emptyTitle'), text: t('propose.emptyText') }} onOpen={(id) => navigation.navigate('Proposal', { id })} />
      <Footer vertical><Button testID="new-refuge" icon="plus" label={t('propose.new')} onPress={() => navigation.navigate('RefugeForm')} /></Footer>
    </Screen>
  );
}
