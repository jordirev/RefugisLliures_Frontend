import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Column, SubmitButton, Text, spacing, useSnackbar } from '../../../design-system';
import { useCancelProposal, useRemoveProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RefugeProposal } from '../../../models';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { useTwoTaps } from '../../shared/useTwoTaps';
import { REVIEW_ERRORS } from '../proposalView';

export function WithdrawProposal({ proposal: { id, status }, label }: { proposal: RefugeProposal; label?: string }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { armed, tap } = useTwoTaps();
  const { mutateAsync: cancel } = useCancelProposal();
  const { mutateAsync: remove } = useRemoveProposal();
  const isReviewed = status === 'approved' || status === 'rejected';
  const text = (part: 'action' | 'text' | 'done') => t(`propose.withdraw.${isReviewed ? status : 'pending'}.${part}`);
  const prompt = t('reform.tapToConfirm');
  return (
    <Column gap={spacing.s8}>
      <SubmitButton
        testID="withdraw-proposal"
        kind={armed ? 'danger' : 'dangerSoft'}
        label={armed ? prompt : label ?? text('action')}
        retryLabel={armed ? prompt : undefined}
        validate={() => tap(id, `${prompt}. ${text('text')}`)}
        action={() => (isReviewed ? remove(id) : cancel(id))}
        errorText={(error) => submitErrorText(error, t, REVIEW_ERRORS)}
        onDone={() => { show(text('done')); navigation.popTo('MyProposals'); }}
      />
      {label ? null : <Text variant="small" tone="soft" align="center">{text('text')}</Text>}
    </Column>
  );
}
