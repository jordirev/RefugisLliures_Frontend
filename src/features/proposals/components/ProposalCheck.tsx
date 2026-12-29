import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Column, Field, Footer, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { PLACE_FIELDS, type Location, type ProposalChanges, type RefugeProposal } from '../../../models';
import { ALREADY_CONFIRMED_CODE, POSSIBLE_DUPLICATES_CODE, type PossibleDuplicate } from '../../../repositories';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { REVIEW_ERRORS } from '../proposalView';
import { correctionOf, draftErrors, draftOf, hasErrors, isChanged, LIMITS, parseCoordinates, type DraftErrors, type RefugeDraft } from '../refugeDraft';
import { usePickedPoint } from '../usePickedPoint';
import { DraftSections, FIELDS, type Section } from './DraftSections';
import { DuplicateNotes } from './DuplicateNotes';
import { PlaceCheck } from './PlaceCheck';
import { WithdrawProposal } from './WithdrawProposal';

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
  const [draft, setDraft] = useState(original);
  const [comment, setComment] = useState(proposal.comment ?? '');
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
  const marks = Object.fromEntries(PLACE_FIELDS.filter((field) => hasMoved || proposal.fields_to_check?.includes(field) || isChanged(original, draft, [field]))
    .map((field) => [field, isChanged(original, draft, [field]) ? 'done' : 'check'] as const));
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
  const accept = () => {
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
      <Body aboveFooter gap={26} padding={styles.body}>
        {status}
        <PlaceCheck value={draft} onChange={set} errors={errors} hasMoved={hasMoved} marks={marks} />
        <Column gap={spacing.s10}>
          <Text variant="section">{t('propose.check.rest')}</Text>
          <DraftSections sections={SECTIONS} original={original} draft={draft} onChange={set} errors={errors} open={open} onOpen={setOpen} onPickPoint={pickOnMap} />
        </Column>
        <Field testID="check-comment" label={t('newRefuge.comment')} optional area={48} maxLength={LIMITS.comment} placeholder={t('newRefuge.commentPlaceholder')} value={comment} onChangeText={setComment} />
        <DuplicateNotes duplicates={duplicates} />
        <SubmitError />
      </Body>
      <Footer>
        <View style={styles.half}><WithdrawProposal proposal={proposal} label={t('propose.check.cancel')} /></View>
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
