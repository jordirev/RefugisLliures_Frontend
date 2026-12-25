import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Body, Card, Chip, Column, EmptyState, Icon, Press, Row, Skeleton, StatusTag, Text, layout, radius, spacing, useColors } from '../../../design-system';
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
  /** Abans de les propostes: les que encara són només al telèfon. */
  waiting?: React.ReactNode;
}

export function ProposalList({ query, initialFilter, withAuthor = false, aboveFooter, empty, onOpen, waiting }: ProposalListProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState(initialFilter);
  const { data, isLoading, isError, refetch } = query;
  const reload = useReload(['proposals']);
  const failed = isError && !data ? <ErrorState title={t('state.errorProposals')} onRetry={() => refetch()} /> : null;
  if (failed && !waiting) return failed;
  const items = (data ?? []).filter((item) => filter === 'all' || item.status === filter).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const isInitial = filter === initialFilter;
  const shownWaiting = filter === 'all' || filter === 'pending' ? waiting : null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={styles.filterRow}>
        {FILTERS.map((value) => <Chip key={value} testID={`filter-${value}`} label={t(`propose.filter.${value}`)} selected={filter === value} onPress={() => setFilter(value)} />)}
      </ScrollView>
      <Body reload={reload} aboveFooter={aboveFooter} gap={spacing.s8} padding={styles.body}>
        {shownWaiting}
        {failed}
        {isLoading ? <Column gap={spacing.s8}><Skeleton width="100%" height={96} rounded={radius.card} /><Skeleton width="100%" height={96} rounded={radius.card} /></Column> : null}
        {!isLoading && !failed && !shownWaiting && !items.length ? <EmptyState icon={{ name: 'edit', tone: 'accent' }} title={isInitial ? empty.title : t('propose.noneTitle')} text={isInitial ? empty.text : t('propose.noneText')} /> : null}
        {items.map((item) => <ProposalCard key={item.id} proposal={item} withAuthor={withAuthor} onPress={onOpen} />)}
      </Body>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingVertical: spacing.s14, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
  filters: { flexGrow: 0, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  filterRow: { gap: spacing.s8, paddingTop: spacing.s4, paddingHorizontal: layout.gutter, paddingBottom: spacing.s10 },
  body: { paddingTop: spacing.s4, paddingBottom: spacing.s20 },
});
