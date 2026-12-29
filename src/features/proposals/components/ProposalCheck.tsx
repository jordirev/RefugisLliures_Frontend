import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { Body, Button, Column, Field, Footer, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { queryKeys } from '../../../config/queryClient';
import { useCancelProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location, ProposalChanges, RefugeProposal } from '../../../models';
import { ALREADY_CONFIRMED_CODE, POSSIBLE_DUPLICATES_CODE, type PossibleDuplicate } from '../../../repositories';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { REVIEW_ERRORS } from '../proposalView';
import { correctionOf, draftErrors, draftOf, hasErrors, isChanged, LIMITS, parseCoordinates, type DraftErrors, type RefugeDraft } from '../refugeDraft';
import { usePickedPoint } from '../usePickedPoint';
import { DraftSections, FIELDS, type Section } from './DraftSections';
import { DuplicateNotes } from './DuplicateNotes';
import { PlaceCheck } from './PlaceCheck';

const SECTIONS: readonly Section[] = ['name', 'coord', 'type', 'condition', 'places', 'amenities', 'description', 'links'];

interface ProposalCheckProps {
  proposal: RefugeProposal;
  picked: RootStackParamList['Proposal'];
  status: React.ReactNode;
  confirm: (confirmation: { proposalId: string; changes: ProposalChanges }) => Promise<unknown>;
}

export function ProposalCheck({ proposal, picked, status, confirm }: ProposalCheckProps) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const [original] = useState(() => draftOf(proposal.payload as Location));
  const client = useQueryClient();
  const { remove, restore } = useUndoableRemoval();
  const { mutateAsync: cancelProposal } = useCancelProposal();
  const editsKey = queryKeys.cancelledEdits(proposal.id);
  const [kept] = useState(() => client.getQueryData<{ draft: RefugeDraft; comment: string }>(editsKey));
  const [draft, setDraft] = useState(kept?.draft ?? original);
  const [comment, setComment] = useState(kept?.comment ?? proposal.comment ?? '');
  useEffect(() => client.removeQueries({ queryKey: queryKeys.cancelledEdits(proposal.id) }), [client, proposal.id]);
  const [open, setOpen] = useState<Section | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [duplicates, setDuplicates] = useState<PossibleDuplicate[]>([]);
  const set = (change: Partial<RefugeDraft>) => setDraft((current) => ({ ...current, ...change }));
  usePickedPoint(picked, (point) => {
    set(point);
    setErrors((current) => ({ ...current, latitude: undefined, longitude: undefined }));
    setOpen('coord');
  });
  const hasMoved = isChanged(original, draft, FIELDS.coord);
  const pickOnMap = () => {
    const { latitude, longitude } = parseCoordinates(draft) ? draft : original;
    navigation.navigate('ProposalPoint', { id: proposal.id, latitude, longitude });
  };
  const validate = () => {
    const found = draftErrors(draft, t);
    setErrors(found);
    const wrong = SECTIONS.find((section) => hasErrors(found, FIELDS[section]));
    if (wrong) setOpen(wrong);
    return !hasErrors(found);
  };
  const cancel = () => {
    client.setQueryData(editsKey, { draft, comment });
    remove(proposal.id, t('propose.withdraw.pending.done'), () => cancelProposal(proposal.id));
    navigation.popTo('MyProposals');
  };
  const accept = () => {
    restore(proposal.id);
    setDuplicates([]);
    const written = comment.trim();
    return confirm({ proposalId: proposal.id, changes: { payload: correctionOf(original, draft), ...(written === (proposal.comment ?? '').trim() ? null : { comment: written || null }) } });
  };
  const errorText = (error: any) => {
    if (error?.code === POSSIBLE_DUPLICATES_CODE && error.duplicates?.length) {
      setDuplicates(error.duplicates);
      return null;
    }
    return error?.code === ALREADY_CONFIRMED_CODE ? t('propose.check.done') : submitErrorText(error, t, REVIEW_ERRORS);
  };
  return (
    <>
      <Body underFooter gap={26} padding={styles.body}>
        {status}
        <PlaceCheck original={original} draft={draft} onChange={set} errors={errors} hasMoved={hasMoved} toCheck={proposal.fields_to_check ?? []} />
        <Column gap={spacing.s10}>
          <Text variant="section">{t('propose.check.rest')}</Text>
          <DraftSections sections={SECTIONS} original={original} draft={draft} onChange={set} errors={errors} open={open} onOpen={setOpen} onPickPoint={pickOnMap} />
        </Column>
        <Field testID="check-comment" label={t('newRefuge.comment')} optional area={48} maxLength={LIMITS.comment} placeholder={t('newRefuge.commentPlaceholder')} value={comment} onChangeText={setComment} />
        <DuplicateNotes duplicates={duplicates} />
        <SubmitError />
      </Body>
      <Footer floating>
        <View style={styles.half}><Button testID="cancel-proposal" kind="neutral" label={t('propose.check.cancel')} onPress={cancel} /></View>
        <View style={styles.half}>
          <SubmitButton
            testID="confirm-proposal"
            label={t('propose.check.accept')}
            validate={validate}
            action={accept}
            errorText={errorText}
            onDone={() => { show(t('propose.check.accepted')); navigation.popTo('MyProposals'); }}
          />
        </View>
      </Footer>
    </>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14, paddingBottom: 28 }, half: { flex: 1 } });
