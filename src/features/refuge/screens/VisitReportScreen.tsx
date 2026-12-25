import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Accordion, Body, Calendar, Card, Column, ConditionPicker, DisclosureField, DisclosureRow, Field, Footer, Header, Note, Rows, Screen, Skeleton, SubmitButton, SubmitError, Text, radius, spacing, useSnackbar, type ConditionLevel } from '../../../design-system';
import { useCreateExperience } from '../../../hooks/useExperiencesQuery';
import { UPLOAD_TIMEOUT_MS } from '../../../hooks/useMediaUpload';
import { useUpdateRefugeProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { capabilities } from '../../../repositories';
import { confirmRightsForSession } from '../../../services/mediaSession';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatLongDate, toISODate } from '../../../utils/dates';
import { formatNumber } from '../../../utils/numbers';
import { AmenityPicker, correctionOf, draftOf, isChanged, KindPicker, type RefugeDraft } from '../../proposals';
import { ErrorState } from '../../shared/ErrorState';
import { MediaTiles } from '../../shared/MediaTiles';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useIsOffline } from '../../shared/useConnectivity';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { useVisitedRefuge } from '../../shared/useSavedRefuge';

const COMMENT_MAX = 2000;

function VisitReport({ refuge }: { refuge: Location }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const offline = useIsOffline();
  const picker = useMediaPicker();
  const { files } = picker;
  const { mutateAsync: createExperience } = useCreateExperience();
  const { mutateAsync: propose } = useUpdateRefugeProposal();
  const { mark } = useVisitedRefuge(refuge.id);
  const today = toISODate(new Date());
  const [date, setDate] = useState(today);
  const [dateOpen, setDateOpen] = useState(false);
  const [condition, setCondition] = useState<ConditionLevel | null>(null);
  const [comment, setComment] = useState('');
  const [original] = useState(() => draftOf(refuge));
  const [draft, setDraft] = useState(original);
  const [errors, setErrors] = useState<{ condition?: string | null; comment?: string | null }>({});
  // El que ja ha arribat no es torna a enviar si falla la resta i es torna a provar
  const sent = useRef({ visit: false, review: false, correction: false });

  const set = (change: Partial<RefugeDraft>) => setDraft((current) => ({ ...current, ...change }));
  const kindChanged = isChanged(original, draft, ['kind']);
  const insideChanged = isChanged(original, draft, ['amenities', 'brokenWall']);
  const corrected = kindChanged || insideChanged;
  const reviewed = condition !== null || !!comment.trim() || files.length > 0;

  // Només cal el dia. Però el servidor no accepta una ressenya sense estat o sense text
  const validate = () => {
    const next = reviewed ? { condition: condition === null ? t('experience.form.conditionRequired') : null, comment: comment.trim() ? null : t('experience.form.commentRequired') } : {};
    setErrors(next);
    return !next.condition && !next.comment;
  };
  /** Visita, ressenya i canvis de la fitxa: al servidor són tres coses independents. */
  const send = async () => {
    const day = capabilities.visitDates ? date : null;
    let queued = offline;
    let mediaFailed = false;
    if (!sent.current.visit) mark(date, offline);
    sent.current.visit = true;
    if (reviewed && !sent.current.review) {
      const input = { refuge_id: refuge.id, comment: comment.trim(), condition: condition!, ...(day ? { visited_on: day } : null) };
      if (files.length) confirmRightsForSession();
      const state = await sendOrQueue({ kind: 'experience', refugeId: refuge.id, input }, async () => {
        const result = await createExperience({ ...input, files });
        mediaFailed = !!result.uploadError || result.failed_files.length > 0;
      });
      queued = queued || state === 'queued';
      sent.current.review = true;
    }
    if (corrected && !sent.current.correction) {
      const payload = correctionOf(original, draft);
      const reason = [t('visitReport.seenOn', { date: formatLongDate(date, i18n.language) }), comment.trim()].filter(Boolean).join(' ');
      const state = await sendOrQueue({ kind: 'correction', refugeId: refuge.id, payload, comment: reason }, () => propose({ refugeId: refuge.id, payload, comment: reason }));
      queued = queued || state === 'queued';
      sent.current.correction = true;
    }
    if (mediaFailed) show(t('experience.form.mediaFailed'), undefined, 'warning');
    else show(t(queued ? 'state.queued' : corrected ? 'visitReport.doneWithChanges' : reviewed ? 'experience.form.published' : 'visitReport.done'));
  };
  const errorText = (error: unknown) => (sent.current.review ? t('visitReport.partly') : getContentErrorMessage(error, t, 'ds.submitFailed').message);

  return (
    <>
      <Body aboveFooter gap={spacing.s24} padding={styles.body}>
        <Text tone="soft">{t('visitReport.intro')}</Text>
        {capabilities.visitDates ? (
          <DisclosureField testID="visit-date" icon="calendar" label={t('experience.form.when')} value={formatLongDate(date, i18n.language)} open={dateOpen} onToggle={() => setDateOpen(!dateOpen)}>
            <Calendar selected={[date]} maxDate={today} onSelect={(day) => { setDate(day); setDateOpen(false); }} />
          </DisclosureField>
        ) : null}
        <Column gap={spacing.s10}>
          <Text variant="card">{t('experience.form.condition')}</Text>
          <ConditionPicker value={condition} onChange={setCondition} />
          {errors.condition ? <Text variant="small" tone="danger" accessibilityRole="alert">{errors.condition}</Text> : null}
        </Column>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('visitReport.asListed')}</Text>
          <Card>
            <Accordion><Rows inset={0}>
              <DisclosureRow testID="visit-kind" title={t(`kinds.${draft.kind}`)} subtitle={t(kindChanged ? 'visitReport.changed' : 'visitReport.check')}>
                <Column style={styles.editor}><KindPicker value={draft.kind} onChange={(kind) => set({ kind })} /></Column>
              </DisclosureRow>
              <DisclosureRow testID="visit-inside" title={`${t('editRefugePage.amenities')}: ${t('editRefugePage.things', { count: draft.amenities.length })}`} subtitle={t(insideChanged ? 'visitReport.changed' : 'visitReport.check')}>
                <Column style={styles.editor}><AmenityPicker compact value={draft} onChange={set} /></Column>
              </DisclosureRow>
            </Rows></Accordion>
          </Card>
          {corrected ? <Text variant="small" tone="soft">{t('visitReport.reviewed')}</Text> : null}
        </Column>
        <Field testID="visit-comment" label={t('experience.form.comment')} optional area={92} value={comment} onChangeText={setComment} maxLength={COMMENT_MAX} error={errors.comment} hint={t('experience.form.counter', { count: comment.length, max: formatNumber(COMMENT_MAX, i18n.language) })} />
        <Column gap={spacing.s10}>
          <Text variant="card">{t('experience.form.media')}</Text>
          {offline ? <Note kind="warning" text={t('experience.form.offlineMedia')} /> : <MediaTiles picker={picker} />}
        </Column>
        <SubmitError />
      </Body>
      <Footer vertical note={files.length ? t('experience.form.rights') : undefined}>
        <SubmitButton
          testID="visit-send"
          label={t(reviewed || corrected ? 'experience.form.publish' : 'visitReport.save')}
          validate={validate}
          action={send}
          timeoutMs={files.length ? UPLOAD_TIMEOUT_MS : undefined}
          errorText={errorText}
          onDone={() => navigation.popTo('Refuge', { id: refuge.id, section: reviewed ? 'experiences' : 'info' })}
        />
      </Footer>
    </>
  );
}

/** «Ja hi he estat»: quan, com s'ha trobat el refugi i, si es vol, la ressenya. Tot alhora i només el dia és obligatori. */
export function VisitReportScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'VisitReport'>>();
  const { refuge, isError, retry } = useKnownRefuge(params.refugeId);
  return (
    <Screen testID="visit-report">
      <Header title={t('visitReport.title')} subtitle={refuge?.name} />
      {refuge ? <VisitReport refuge={refuge} /> : isError ? <ErrorState title={t('state.errorRefuge')} onRetry={() => retry()} /> : <Body><Skeleton width="100%" height={420} rounded={radius.card} /></Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 },
  editor: { paddingHorizontal: spacing.s14, paddingBottom: spacing.s14 },
});
