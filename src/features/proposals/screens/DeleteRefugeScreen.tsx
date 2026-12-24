import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, Field, Footer, Header, ListRow, Screen, SubmitButton, SubmitError, spacing, useSnackbar } from '../../../design-system';
import { useDeleteRefugeProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { LIMITS } from '../refugeDraft';

export function DeleteRefugeScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'DeleteRefuge'>>();
  const { show } = useSnackbar();
  const { refuge } = useKnownRefuge(params.id, { summary: true });
  const { mutateAsync: propose } = useDeleteRefugeProposal();
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const validate = () => {
    const missing = LIMITS.correctionComment - comment.trim().length;
    setError(missing > 0 ? t('editRefugePage.seenShort', { count: missing }) : null);
    return missing <= 0;
  };
  return (
    <Screen testID="delete-refuge">
      <Header title={t('deleteRefugePage.title')} />
      <Body aboveFooter gap={spacing.s20} padding={styles.body}>
        {refuge ? <RefugeListItem refuge={refuge} /> : null}
        <Field testID="delete-comment" label={t('deleteRefugePage.why')} area={110} maxLength={LIMITS.comment} value={comment} onChangeText={setComment} error={error} hint={t('deleteRefugePage.hint')} />
        <Card><ListRow testID="delete-edit-instead" icon="edit" title={t('deleteRefugePage.closedTitle')} subtitle={t('deleteRefugePage.closedText')} onPress={() => navigation.replace('EditRefuge', { id: params.id })} /></Card>
        <SubmitError />
      </Body>
      <Footer vertical note={t('deleteRefugePage.note')}>
        <SubmitButton
          testID="delete-refuge-submit"
          label={t('deleteRefugePage.submit')}
          validate={validate}
          action={() => propose({ refugeId: params.id, comment: comment.trim() })}
          errorText={(failure) => getContentErrorMessage(failure, t, 'ds.submitFailed').message}
          onDone={(proposal) => { show(t('propose.sent')); navigation.replace('Proposal', { id: (proposal as { id: string }).id }); }}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
