import React, { useState } from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Column, SubmitButton, Text, spacing, useSnackbar } from '../../../design-system';
import { useCancelProposal, useRemoveProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RefugeProposal } from '../../../models';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { REVIEW_ERRORS } from '../proposalView';

export function WithdrawProposal({ proposal: { id, status } }: { proposal: RefugeProposal }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { mutateAsync: cancel } = useCancelProposal();
  const { mutateAsync: remove } = useRemoveProposal();
  const [confirming, setConfirming] = useState(false);
  const text = (part: 'action' | 'confirm' | 'text' | 'done') => t(`propose.withdraw.${status}.${part}`);
  if (!confirming) return <Button testID="withdraw-proposal" kind="dangerSoft" label={text('action')} onPress={() => setConfirming(true)} />;
  return (
    <Column gap={spacing.s8}>
      <SubmitButton
        testID="withdraw-confirm"
        kind="danger"
        label={text('confirm')}
        action={() => (status === 'pending' ? cancel(id) : remove(id))}
        errorText={(error) => submitErrorText(error, t, REVIEW_ERRORS)}
        onDone={() => { show(text('done')); navigation.popTo('MyProposals'); }}
      />
      <Text variant="small" tone="soft" align="center">{text('text')}</Text>
    </Column>
  );
}
