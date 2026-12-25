import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Calendar, Column, ConditionPicker, Field, Footer, Header, Note, Screen, Skeleton, Steps, SubmitButton, SubmitError, Text, radius, spacing, useSnackbar, type ConditionLevel } from '../../../design-system';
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
import { AmenityPicker, correctionOf, DataFields, draftErrors, draftOf, hasErrors, KindPicker, LIMITS, type DraftErrors, type DraftField, type RefugeDraft } from '../../proposals';
import { ErrorState } from '../../shared/ErrorState';
import { MediaTiles } from '../../shared/MediaTiles';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useIsOffline } from '../../shared/useConnectivity';
import { useFormSteps } from '../../shared/useFormSteps';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { useQueuedText } from '../../shared/useUnsent';
import { useVisitedRefuge } from '../../shared/useSavedRefuge';

const COMMENT_MAX = 2000;
/** La ressenya i els canvis s'envien l'un darrere l'altre: amb mala cobertura, cadascun s'espera abans de desar-se. */
const TWO_SENDS_MS = 30_000;
const STEPS = ['day', 'data', 'kind', 'inside', 'review'] as const;
const LAST = STEPS.length - 1;
/** Els altres camps o no s'editen aquí o no es poden escriure malament. */
const CHECKED: readonly DraftField[] = ['name', 'altitude'];

function VisitReport({ refuge }: { refuge: Location }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const offline = useIsOffline();
  const queuedText = useQueuedText();
  const picker = useMediaPicker();
  const { files } = picker;
  const { mutateAsync: createExperience } = useCreateExperience();
  const { mutateAsync: propose } = useUpdateRefugeProposal();
  const { mark } = useVisitedRefuge(refuge.id);
  const today = toISODate(new Date());
  const [date, setDate] = useState(today);
  const { step, previous, goTo, leave, leaving, sending } = useFormSteps();
  const [condition, setCondition] = useState<ConditionLevel | null>(null);
  const [comment, setComment] = useState('');
  const [original] = useState(() => draftOf(refuge));
  const [draft, setDraft] = useState(original);
  const [errors, setErrors] = useState<{ condition?: string | null; comment?: string | null }>({});
  const [draftProblems, setDraftProblems] = useState<DraftErrors>({});
  // El que ja ha arribat no es torna a enviar si falla la resta i es torna a provar
  const sent = useRef({ visit: false, review: false, correction: false });

  const set = (change: Partial<RefugeDraft>) => setDraft((current) => ({ ...current, ...change }));
  const correction = correctionOf(original, draft);
  const corrected = Object.keys(correction).length > 0;
  const reviewed = condition !== null || !!comment.trim() || files.length > 0;

  // Només cal el dia. Però el servidor no accepta una ressenya sense estat o sense text
  const validate = () => {
    const next = reviewed ? { condition: condition === null ? t('experience.form.conditionRequired') : null, comment: comment.trim() ? null : t('experience.form.commentRequired') } : {};
    setErrors(next);
    return !next.condition && !next.comment;
  };
  const goNext = () => {
    const found = step === 1 ? draftErrors(draft, t) : {};
    setDraftProblems(found);
    if (!hasErrors(found, CHECKED)) goTo(step + 1);
  };
  const send = async () => {
    sending.current = true;
    try {
      await sendAll();
    } finally {
      sending.current = false;
    }
  };
  /** Visita, ressenya i canvis de la fitxa: al servidor són tres coses independents. */
  const sendAll = async () => {
    const day = capabilities.visitDates ? date : null;
    let queued = offline;
    let mediaFailed = false;
    if (!sent.current.visit) mark(date);
    sent.current.visit = true;
    if (reviewed && !sent.current.review) {
      const input = { refuge_id: refuge.id, comment: comment.trim(), condition: condition!, ...(day ? { visited_on: day } : null) };
      if (files.length) confirmRightsForSession();
      const state = await sendOrQueue({ kind: 'experience', refugeId: refuge.id, input }, async () => {
        const result = await createExperience({ ...input, files });
        mediaFailed = !!result.uploadError || result.failed_files.length > 0;
      }, { orFail: files.length > 0 });
      queued = queued || state === 'queued';
      sent.current.review = true;
    }
    if (corrected && !sent.current.correction) {
      const reason = [t('visitReport.seenOn', { date: formatLongDate(date, i18n.language) }), comment.trim()].filter(Boolean).join(' ');
      const state = await sendOrQueue({ kind: 'correction', refugeId: refuge.id, payload: correction, comment: reason }, () => propose({ refugeId: refuge.id, payload: correction, comment: reason }));
      queued = queued || state === 'queued';
      sent.current.correction = true;
    }
    if (mediaFailed) show(t('experience.form.mediaFailed'), undefined, 'warning');
    else show(queued ? queuedText : t(corrected ? 'visitReport.doneWithChanges' : reviewed ? 'experience.form.published' : 'visitReport.done'));
  };
  const errorText = (error: unknown) => (sent.current.review ? t('visitReport.partly') : getContentErrorMessage(error, t, 'ds.submitFailed').message);

  const done = () => {
    leaving.current = true;
    navigation.popTo('Refuge', { id: refuge.id, section: reviewed ? 'experiences' : 'info' });
  };
  const submit = { validate, action: send, timeoutMs: files.length ? UPLOAD_TIMEOUT_MS : TWO_SENDS_MS, errorText, onDone: done };
  // Amb el dia n'hi ha prou: si no s'ha tocat res més, es pot desar sense passar pels altres passos
  const quick = step === 0 && !reviewed && !corrected;

  return (
    <>
      <Header title={t('visitReport.title')} subtitle={refuge.name} backIcon="close" backLabel={t('newRefuge.close')} onBack={leave} />
      <Steps steps={STEPS.map((key, index) => ({ label: t(`visitReport.steps.${key}`), onPress: () => goTo(index) }))} current={step} from={previous} />
      <Body aboveFooter key={step} gap={spacing.s20} padding={styles.body}>
        {step === 0 ? (
          <>
            <Column gap={spacing.s4}><Text variant="section">{t('experience.form.when')}</Text><Text tone="soft">{t('visitReport.intro')}</Text></Column>
            <Calendar selected={[date]} maxDate={today} onSelect={setDate} />
          </>
        ) : null}
        {step === 1 || step === 2 || step === 3 ? <Column gap={spacing.s4}><Text variant="section">{t('visitReport.asListed')}</Text><Text tone="soft">{t('visitReport.onlyWrong')}</Text></Column> : null}
        {step === 1 ? <DataFields value={draft} onChange={set} errors={draftProblems} /> : null}
        {step === 2 ? (
          <>
            <KindPicker value={draft.kind} onChange={(kind) => set({ kind })} />
            <Field testID="refuge-description" label={t('newRefuge.description')} optional area={110} maxLength={LIMITS.description} value={draft.description} onChangeText={(description) => set({ description })} />
          </>
        ) : null}
        {step === 3 ? <AmenityPicker value={draft} onChange={set} /> : null}
        {step === LAST ? (
          <>
            <Column gap={spacing.s10}>
              <Text variant="card">{t('experience.form.condition')}<Text variant="small" tone="soft">{` ${t('ds.optional')}`}</Text></Text>
              <ConditionPicker value={condition} onChange={setCondition} />
              {errors.condition ? <Text variant="small" tone="danger" accessibilityRole="alert">{errors.condition}</Text> : null}
            </Column>
            <Field testID="visit-comment" label={t('experience.form.comment')} optional area={92} value={comment} onChangeText={setComment} maxLength={COMMENT_MAX} error={errors.comment} hint={t('experience.form.counter', { count: comment.length, max: formatNumber(COMMENT_MAX, i18n.language) })} />
            <Column gap={spacing.s10}>
              <Text variant="card">{t('experience.form.media')}</Text>
              {offline ? <Note kind="warning" text={t('experience.form.offlineMedia')} /> : <MediaTiles picker={picker} />}
            </Column>
            {corrected ? <Note kind="info" text={t('visitReport.reviewed')} /> : null}
          </>
        ) : null}
        <SubmitError />
      </Body>
      <Footer note={step === LAST && files.length ? t('experience.form.rights') : undefined}>
        {step > 0 ? <View style={styles.back}><Button testID="visit-back" kind="secondary" label={t('newRefuge.back')} onPress={() => goTo(step - 1)} /></View> : null}
        {quick ? <View style={styles.flex}><SubmitButton testID="visit-quick" kind="secondary" label={t('visitReport.save')} {...submit} /></View> : null}
        <View style={styles.flex}>
          {step < LAST ? <Button testID="visit-next" label={t('newRefuge.next')} onPress={goNext} />
            : <SubmitButton testID="visit-send" label={t(reviewed || corrected ? 'experience.form.publish' : 'visitReport.save')} {...submit} />}
        </View>
      </Footer>
    </>
  );
}

/** «Ja hi he estat», per passos: el dia, si el refugi és com diu la fitxa i, si es vol, la ressenya. Només el dia és obligatori. */
export function VisitReportScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'VisitReport'>>();
  const { refuge, isError, retry } = useKnownRefuge(params.refugeId);
  return (
    <Screen testID="visit-report">
      {refuge ? <VisitReport refuge={refuge} /> : (
        <>
          <Header title={t('visitReport.title')} />
          {isError ? <ErrorState title={t('state.errorRefuge')} onRetry={() => retry()} /> : <Body><Skeleton width="100%" height={420} rounded={radius.card} /></Body>}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 },
  flex: { flex: 1 },
  back: { width: 118 },
});
