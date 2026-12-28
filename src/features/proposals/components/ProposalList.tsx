import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Body, Card, Column, EmptyState, Icon, Press, Row, Skeleton, StatusTag, SwipeTabs, Text, radius, spacing, useColors } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RefugeProposal, RefugeProposalStatus } from '../../../models';
import { formatDay } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { useAuthor } from '../../shared/useAuthor';
import { nameOf, statusOf, summaryOf } from '../proposalView';

export type ProposalFilter = 'all' | RefugeProposalStatus;
const FILTERS: readonly ProposalFilter[] = ['all', 'pending', 'approved', 'rejected'];

function ProposalCard({ proposal, withAuthor, onPress }: { proposal: RefugeProposal; withAuthor: boolean; onPress: (id: string) => void }) {
  const colors = useColors();
  const { t, i18n } = useTranslation();
  const { name, isKnown } = useAuthor(withAuthor ? proposal.creator_uid : undefined);
  const action = withAuthor && isKnown ? t(`propose.by.${proposal.action}`, { name }) : t(`propose.action.${proposal.action}`);
  const summary = proposal.status === 'rejected' && proposal.rejection_reason ? proposal.rejection_reason : summaryOf(proposal, i18n.language, t);
  return (
    <Card>
      <Press testID={`proposal-${proposal.id}`} feedback="fade" onPress={() => onPress(proposal.id)} style={styles.card}>
        <Column flex={1} gap={3}>
          <Row gap={spacing.s8}><Text variant="card" numberOfLines={1} style={styles.flex}>{nameOf(proposal)}</Text><StatusTag status={statusOf(proposal)} /></Row>
          {summary ? <Text numberOfLines={2}>{summary}</Text> : null}
          <Text variant="small" tone="soft">{`${action}, ${formatDay(proposal.created_at, i18n.language)}`}</Text>
        </Column>
        <Icon name="chevronRight" size={17} color={colors.border} strokeWidth={2.2} />
      </Press>
    </Card>
  );
}

interface ProposalListProps {
  query: { data?: RefugeProposal[]; isLoading: boolean; isError: boolean; refetch: () => unknown };
  initialFilter: ProposalFilter;
  withAuthor?: boolean;
  empty: { title: string; text: string };
  onOpen: (id: string) => void;
  aboveFooter?: boolean;
  waiting?: React.ReactNode;
}

export function ProposalList({ query, initialFilter, withAuthor = false, aboveFooter, empty, onOpen, waiting }: ProposalListProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<ProposalFilter>(initialFilter);
  const { data, isLoading, isError, refetch } = query;
  const reload = useReload(['proposals']);
  const failed = isError && !data ? <ErrorState title={t('state.errorProposals')} onRetry={() => refetch()} /> : null;
  if (failed && !waiting) return failed;
  const isToCheck = (item: RefugeProposal) => Number(item.status === 'to_check');
  const sorted = [...(data ?? [])].sort((a, b) => isToCheck(b) - isToCheck(a) || b.created_at.localeCompare(a.created_at));
  const loading = <Column gap={spacing.s8}><Skeleton width="100%" height={96} rounded={radius.card} /><Skeleton width="100%" height={96} rounded={radius.card} /></Column>;

  const page = (kind: ProposalFilter) => {
    const items = kind === 'all' ? sorted : sorted.filter((item) => item.status === kind || (kind === 'pending' && isToCheck(item)));
    const isInitial = kind === initialFilter;
    const shownWaiting = kind === 'all' || kind === 'pending' ? waiting : null;
    return (
      <Body key={kind} reload={reload} aboveFooter={aboveFooter} gap={spacing.s8} padding={styles.body}>
        {shownWaiting}
        {failed}
        {isLoading ? loading : null}
        {!isLoading && !failed && !shownWaiting && !items.length ? <EmptyState icon={{ name: 'edit', tone: 'accent' }} title={isInitial ? empty.title : t('propose.noneTitle')} text={isInitial ? empty.text : t('propose.noneText')} /> : null}
        {items.map((item) => <ProposalCard key={item.id} proposal={item} withAuthor={withAuthor} onPress={onOpen} />)}
      </Body>
    );
  };
  return (
    <SwipeTabs<ProposalFilter> testID="filter" value={filter} onChange={setFilter} options={FILTERS.map((value) => ({ value, label: t(`propose.filter.${value}`) }))} placeholder={<Body gap={spacing.s8} padding={styles.body}>{loading}</Body>}>
      {FILTERS.map(page)}
    </SwipeTabs>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingVertical: spacing.s14, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
  body: { paddingTop: spacing.s4, paddingBottom: spacing.s20 },
});
