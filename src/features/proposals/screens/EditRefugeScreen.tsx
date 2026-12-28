import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Field, Footer, Header, Screen, Skeleton, SubmitButton, SubmitError, Text, radius, spacing, useSnackbar } from '../../../design-system';
import { useUpdateRefugeProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { LINK_ALREADY_USED_CODE } from '../../../repositories';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { ErrorState } from '../../shared/ErrorState';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useQueuedText } from '../../shared/useUnsent';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { DraftSections, FIELDS, type Section } from '../components/DraftSections';
import { correctionOf, draftErrors, draftOf, hasErrors, isChanged, LIMITS, parseCoordinates, type DraftErrors, type RefugeDraft } from '../refugeDraft';
import { usePickedPoint } from '../usePickedPoint';

const SECTIONS: readonly Section[] = ['name', 'place', 'coord', 'type', 'altitude', 'places', 'amenities', 'description', 'links'];

function Correction({ refuge, picked }: { refuge: Location; picked: RootStackParamList['EditRefuge'] }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const queuedText = useQueuedText();
  const { mutateAsync: propose } = useUpdateRefugeProposal();
  const [original] = useState(() => draftOf(refuge));
  const [draft, setDraft] = useState(original);
  const [open, setOpen] = useState<Section | null>(null);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<DraftErrors>({});
  const [commentError, setCommentError] = useState<string | null>(null);
  const [nothing, setNothing] = useState(false);
  const set = (change: Partial<RefugeDraft>) => { setNothing(false); setDraft((current) => ({ ...current, ...change })); };
  usePickedPoint(picked, (point) => {
    set(point);
    setErrors((current) => ({ ...current, latitude: undefined, longitude: undefined }));
    setOpen('coord');
  });
  useEffect(() => { if (picked.section) setOpen(picked.section); }, [picked.section]);
  const pickOnMap = () => {
    const { latitude, longitude } = parseCoordinates(draft) ? draft : original;
    navigation.navigate('RefugePoint', { id: refuge.id, latitude, longitude });
  };
  const changed = SECTIONS.filter((section) => isChanged(original, draft, FIELDS[section]));
  const validate = () => {
    const found = draftErrors(draft, t);
    setErrors(found);
    const wrong = SECTIONS.find((section) => hasErrors(found, FIELDS[section]));
    if (wrong) setOpen(wrong);
    setNothing(!changed.length);
    const missing = LIMITS.correctionComment - comment.trim().length;
    setCommentError(missing > 0 ? t('editRefugePage.seenShort', { count: missing }) : null);
    return !wrong && changed.length > 0 && missing <= 0;
  };
  const send = async () => {
    const correction = { refugeId: refuge.id, payload: correctionOf(original, draft), comment: comment.trim() };
    let proposal: { id: string } | null = null;
    const state = await sendOrQueue({ kind: 'correction', ...correction }, async () => { proposal = await propose(correction); });
    return state === 'sent' ? proposal : null;
  };
  return (
    <>
      <Body aboveFooter gap={18} padding={styles.body}>
        <Text tone="soft">{t('editRefugePage.intro', { count: changed.length })}</Text>
        <DraftSections sections={SECTIONS} original={original} draft={draft} onChange={set} errors={errors} open={open} onOpen={setOpen} onPickPoint={pickOnMap} />
        {nothing ? <Text variant="small" tone="danger" accessibilityRole="alert">{t('editRefugePage.nothing')}</Text> : null}
        <Field testID="correct-comment" label={t('editRefugePage.seen')} area={66} maxLength={LIMITS.comment} value={comment} onChangeText={setComment} error={commentError} hint={t('editRefugePage.seenHint')} />
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton
          testID="correct-submit"
          label={t('editRefugePage.submit')}
          validate={validate}
          action={send}
          errorText={(error) => (error?.code === LINK_ALREADY_USED_CODE ? t('newRefuge.linkUsed') : submitErrorText(error, t))}
          onDone={(proposal: { id: string } | null) => {
            show(proposal ? t('propose.sent') : queuedText);
            if (proposal) navigation.replace('Proposal', { id: proposal.id });
            else navigation.replace('MyProposals');
          }}
        />
      </Footer>
    </>
  );
}

export function EditRefugeScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'EditRefuge'>>();
  const { refuge, isError, retry } = useKnownRefuge(params.id);
  return (
    <Screen testID="edit-refuge">
      <Header title={t('editRefugePage.title')} subtitle={refuge?.name} />
      {refuge ? <Correction refuge={refuge} picked={params} /> : isError ? <ErrorState title={t('state.errorRefuge')} onRetry={() => retry()} /> : <Body><Skeleton width="100%" height={420} rounded={radius.card} /></Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s12, paddingBottom: spacing.s8 } });
