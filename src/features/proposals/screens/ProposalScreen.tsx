import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Body, Button, Card, Column, Footer, Header, ListRow, Note, Row, Screen, Steps, SubmitButton, SubmitError, Text, spacing, useSnackbar, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RefugeProposal } from '../../../models';
import { ALREADY_CONFIRMED_CODE } from '../../../repositories';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { formatDay } from '../../../utils/dates';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { useAuthor } from '../../shared/useAuthor';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useLastSeen } from '../../shared/useLastSeen';
import { ChangeCard } from '../components/ChangeCard';
import { MissingProposal } from '../components/MissingProposal';
import { PlaceCheck } from '../components/PlaceCheck';
import { WithdrawProposal } from '../components/WithdrawProposal';
import { REVIEW_ERRORS, changesOf, nameOf, outdatedFieldsOf, rejectionOf } from '../proposalView';
import { altitudeError, placeDraftOf, placeOfDraft, type DraftErrors, type PlaceDraft } from '../refugeDraft';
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
  const isDone = proposal.status === 'approved' || proposal.status === 'rejected';
  const rejection = rejectionOf(proposal, t);
  const date = formatDay((isDone && proposal.reviewed_at) || proposal.created_at, i18n.language);
  return (
    <Column gap={spacing.s8}>
      <Card><Steps style={styles.steps} current={isDone ? 2 : proposal.status === 'to_check' ? 0 : 1} steps={(['sent', 'review', 'result'] as const).map((step) => ({ label: t(`propose.steps.${step}`) }))} /></Card>
      {rejection ? <Note kind="error" title={t('propose.rejectedWhy')} text={rejection} /> : null}
      <Text variant="small" tone="soft">{t(`propose.status.${proposal.status}`, { date })}</Text>
    </Column>
  );
}

export function ProposalScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'Proposal'>>();
  return <ProposalDetail key={params.id} params={params} />;
}

function ProposalDetail({ params }: { params: RootStackParamList['Proposal'] }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { proposal: found, approvedBefore, canReview, canConfirm, uid, isLoading, approve, confirm } = useProposal(params.id, !!params.review);
  const proposal = useLastSeen(found ?? undefined, params.id);
  const isReview = !!params.review;
  const [edited, setEdited] = useState<Partial<PlaceDraft>>({});
  const [errors, setErrors] = useState<DraftErrors>({});
  const { refuge: current } = useKnownRefuge(isReview && proposal?.action === 'update' ? proposal.refuge_id ?? undefined : undefined);
  if (!proposal) return <MissingProposal title={t('propose.manage')} isLoading={isLoading} />;
  const isMine = proposal.creator_uid === uid;
  const place = { ...placeDraftOf(proposal.payload ?? {}), ...edited };
  const changes = changesOf(proposal, i18n.language, t).filter(({ key }) => !canConfirm || !(key in place));
  const validate = () => {
    const altitude = altitudeError(place.altitude, t);
    setErrors({ altitude });
    return !altitude;
  };
  const outdated = proposal.status === 'pending' && current ? outdatedFieldsOf(proposal, current, i18n.language, t) : [];
  const isNew = proposal.action === 'create';
  const refugeId = proposal.refuge_id;
  return (
    <Screen testID={isReview ? 'review-proposal' : 'proposal-screen'}>
      <Header title={t(`propose.action.${proposal.action}`)} subtitle={nameOf(proposal)} />
      <Body aboveFooter={canReview || canConfirm} gap={26} padding={styles.body}>
        {isReview && proposal.status === 'pending' ? null : <StatusCard proposal={proposal} />}
        {canConfirm ? <PlaceCheck value={place} onChange={(change) => setEdited((current) => ({ ...current, ...change }))} errors={errors} /> : null}
        {proposal.action === 'delete' && proposal.refuge_snapshot ? (
          <Column gap={spacing.s10}><Text variant="section">{t('propose.deleteWhat')}</Text><RefugeListItem refuge={proposal.refuge_snapshot} /></Column>
        ) : null}
        {isReview && proposal.unreadable_fields?.length ? <Note kind="warning" text={t('propose.unreadable', { fields: proposal.unreadable_fields.join(', ') })} /> : null}
        {outdated.length ? <Note kind="warning" text={t('propose.outdated', { fields: outdated.join(', ') })} /> : null}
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
        {isMine && !isReview && proposal.status !== 'approved' ? <WithdrawProposal key={proposal.status} proposal={proposal} /> : null}
        <SubmitError />
      </Body>
      {canConfirm ? (
        <Footer vertical note={t('propose.check.note')}>
          <SubmitButton
            testID="confirm-proposal"
            label={t('propose.check.accept')}
            validate={validate}
            action={() => confirm(proposal.id, placeOfDraft(place))}
            errorText={(error) => (error?.code === ALREADY_CONFIRMED_CODE ? t('propose.check.done') : submitErrorText(error, t, REVIEW_ERRORS))}
            onDone={() => { show(t('propose.check.accepted')); navigation.popTo('MyProposals'); }}
          />
        </Footer>
      ) : null}
      {canReview ? (
        <Footer>
          <View style={styles.flex}><Button testID="reject-proposal" kind="dangerSoft" label={t('propose.reject')} onPress={() => navigation.navigate('RejectProposal', { id: proposal.id })} /></View>
          <View style={styles.flex}>
            <SubmitButton
              testID="approve-proposal"
              label={t('propose.approve')}
              action={() => approve(proposal)}
              errorText={(error) => submitErrorText(error, t, REVIEW_ERRORS)}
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
