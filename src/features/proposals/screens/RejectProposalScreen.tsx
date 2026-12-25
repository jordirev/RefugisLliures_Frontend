import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, Column, Field, Footer, Header, RadioRow, Rows, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { useAuthor } from '../../shared/useAuthor';
import { useLastSeen } from '../../shared/useLastSeen';
import { MissingProposal } from '../components/MissingProposal';
import { nameOf } from '../proposalView';
import { useProposal } from '../useProposal';

const REASONS = ['unverified', 'exists', 'wrong', 'other'] as const;
const EXPLANATION_MAX = 1000;

export function RejectProposalScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RejectProposal'>>();
  const { show } = useSnackbar();
  const { proposal: found, canReview, isLoading, reject } = useProposal(params.id, true);
  // En enviar-ho deixa d'estar pendent, i la pantalla encara s'està tancant
  const proposal = useLastSeen(canReview && found ? found : undefined);
  const { name, isKnown } = useAuthor(proposal?.creator_uid);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('unverified');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!proposal) return <MissingProposal title={t('propose.rejectTitle')} isLoading={isLoading} />;
  const validate = () => {
    const next = reason === 'other' && !text.trim() ? t('propose.explainRequired') : null;
    setError(next);
    return !next;
  };
  // El servidor només té un camp: el motiu triat hi va primer
  const submit = () => reject(proposal.id, [reason === 'other' ? null : `${t(`propose.rejectReasons.${reason}`)}.`, text.trim()].filter(Boolean).join(' '));
  return (
    <Screen testID="reject-screen">
      <Header title={t('propose.rejectTitle')} subtitle={nameOf(proposal)} />
      <Body aboveFooter gap={22} padding={styles.body}>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('propose.whyReject')}</Text>
          <Card><Rows>{REASONS.map((value) => <RadioRow key={value} testID={`reason-${value}`} title={t(`propose.rejectReasons.${value}`)} selected={reason === value} onPress={() => setReason(value)} />)}</Rows></Card>
        </Column>
        <Field testID="reject-text" label={isKnown ? t('propose.explain', { name }) : t('propose.explainAny')} area={88} value={text} onChangeText={setText} maxLength={EXPLANATION_MAX} error={error} hint={t('propose.explainHint')} />
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton testID="reject-submit" kind="dangerSoft" label={t('propose.rejectSubmit')} validate={validate} action={submit} errorText={(failure) => (failure?.code === 'already_reviewed' ? t('propose.alreadyReviewed') : getContentErrorMessage(failure, t, 'ds.submitFailed').message)} onDone={() => { show(t('propose.rejected')); navigation.popTo('ManageProposals'); }} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
