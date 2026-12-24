import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Body, Button, Card, Column, EmptyState, Footer, Header, ListRow, Note, Row, Screen, Skeleton, Steps, SubmitButton, SubmitError, Text, spacing, useSnackbar, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RefugeProposal } from '../../../models';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatDay } from '../../../utils/dates';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { useAuthor } from '../../shared/useAuthor';
import { ChangeCard } from '../components/ChangeCard';
import { changesOf, nameOf } from '../proposalView';
import { useProposal } from '../useProposal';

function CommentCard({ proposal, subtitle }: { proposal: RefugeProposal; subtitle: string }) {
  const styles = useThemed(sheet);
  const { name, avatar } = useAuthor(proposal.creator_uid);
  return (
    <Card padded>
      <Column gap={spacing.s10}>
        <Row gap={spacing.s12}><Avatar {...avatar} size={36} /><Column flex={1}><Text weight="semibold">{name}</Text><Text variant="small" tone="soft">{subtitle}</Text></Column></Row>
        <Text style={styles.comment}>{proposal.comment}</Text>
      </Column>
    </Card>
  );
}

function StatusCard({ proposal }: { proposal: RefugeProposal }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const isDone = proposal.status !== 'pending';
  const date = formatDay((isDone && proposal.reviewed_at) || proposal.created_at, i18n.language);
  return (
    <Column gap={spacing.s8}>
      <Card><Steps style={styles.steps} current={isDone ? 2 : 1} steps={(['sent', 'review', 'result'] as const).map((step) => ({ label: t(`propose.steps.${step}`) }))} /></Card>
      {proposal.status === 'rejected' && proposal.rejection_reason ? <Note kind="error" title={t('propose.rejectedWhy')} text={proposal.rejection_reason} /> : null}
      <Text variant="small" tone="soft">{t(`propose.status.${proposal.status}`, { date })}</Text>
    </Column>
  );
}

/** Una proposta: qui l'ha enviada en segueix l'estat; qui administra la decideix. */
export function ProposalScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Proposal'>>();
  const { show } = useSnackbar();
  const { proposal, approvedBefore, canReview, isMine, isLoading, approve } = useProposal(params.id, !!params.review);
  if (!proposal) {
    return (
      <Screen>
        <Header title={t('propose.manage')} />
        {isLoading ? <Body><Skeleton width="100%" height={90} rounded={20} /><Skeleton width="100%" height={150} rounded={20} /></Body> : <EmptyState icon={{ name: 'edit', tone: 'accent' }} title={t('propose.gone')} text="" />}
      </Screen>
    );
  }
  const changes = changesOf(proposal, i18n.language, t);
  const isReview = !!params.review;
  const isNew = proposal.action === 'create';
  const refugeId = proposal.refuge_id;
  return (
    <Screen testID={isReview ? 'review-proposal' : 'proposal-screen'}>
      <Header title={t(`propose.action.${proposal.action}`)} subtitle={nameOf(proposal)} />
      <Body aboveFooter={canReview} gap={26} padding={styles.body}>
        {isReview && proposal.status === 'pending' ? null : <StatusCard proposal={proposal} />}
        {proposal.action === 'delete' && proposal.refuge_snapshot ? (
          <Column gap={spacing.s10}><Text variant="section">{t('propose.deleteWhat')}</Text><RefugeListItem refuge={proposal.refuge_snapshot} /></Column>
        ) : null}
        {changes.length ? (
          <Column gap={spacing.s10}>
            <Text variant="section">{t(isNew ? 'propose.data' : 'propose.changes')}</Text>
            {isNew ? (
              <Card>{changes.map((change, index) => <Column key={change.key} gap={1} style={[styles.datum, index ? styles.line : null]}><Text variant="small" tone="soft">{change.label}</Text><Text weight="medium">{change.after}</Text></Column>)}</Card>
            ) : <Column gap={spacing.s8}>{changes.map((change) => <ChangeCard key={change.key} change={change} />)}</Column>}
          </Column>
        ) : null}
        {proposal.comment ? (
          <Column gap={spacing.s10}>
            <Text variant="section">{t(isMine && !isReview ? 'propose.yourComment' : 'propose.why')}</Text>
            <CommentCard proposal={proposal} subtitle={isReview ? t('propose.approvedBefore', { count: approvedBefore }) : formatDay(proposal.created_at, i18n.language)} />
          </Column>
        ) : null}
        {isReview && refugeId ? <Card><ListRow testID="open-current" icon="map" title={t('propose.openRefuge')} onPress={() => navigation.navigate('Refuge', { id: refugeId })} /></Card> : null}
        <SubmitError />
      </Body>
      {canReview ? (
        <Footer>
          <View style={styles.flex}><Button testID="reject-proposal" kind="dangerSoft" label={t('propose.reject')} onPress={() => navigation.navigate('RejectProposal', { id: proposal.id })} /></View>
          <View style={styles.flex}>
            <SubmitButton
              testID="approve-proposal"
              label={t('propose.approve')}
              action={approve}
              errorText={(error) => (error?.code === 'already_reviewed' ? t('propose.alreadyReviewed') : getContentErrorMessage(error, t, 'ds.submitFailed').message)}
              onDone={() => { show(t('propose.approved')); navigation.popTo('ManageProposals'); }}
            />
          </View>
        </Footer>
      ) : null}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingTop: spacing.s14, paddingBottom: 28 },
  steps: { paddingTop: spacing.s10, paddingHorizontal: spacing.s14, paddingBottom: spacing.s8 },
  comment: { lineHeight: 24 },
  datum: { paddingVertical: spacing.s10, paddingHorizontal: spacing.s16 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
}));
