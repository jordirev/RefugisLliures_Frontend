import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Calendar, CheckRow, Column, ConditionPicker, DisclosureField, Field, Footer, Header, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar, type ConditionLevel } from '../../../design-system';
import { useExperiences, useUpdateExperience } from '../../../hooks/useExperiencesQuery';
import { UPLOAD_TIMEOUT_MS } from '../../../hooks/useMediaUpload';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Experience } from '../../../models';
import { capabilities } from '../../../repositories';
import { confirmRightsForSession } from '../../../services/mediaSession';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatLongDate, toISODate } from '../../../utils/dates';
import { formatNumber } from '../../../utils/numbers';
import { MediaTiles } from '../../shared/MediaTiles';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { useVisitedRefuge } from '../../shared/useSavedRefuge';
import { useSendExperience, useSendMedia } from '../../shared/useSendMedia';
import { useQueuedText } from '../../shared/useUnsent';
import { useKnownRefuge } from '../../shared/useKnownRefuge';

const COMMENT_MAX = 2000;

function ExperienceForm({ refugeId, refugeName, experience }: { refugeId: string; refugeName: string; experience?: Experience }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const queuedText = useQueuedText();
  const picker = useMediaPicker();
  const sendExperience = useSendExperience();
  const { sendMedia } = useSendMedia();
  const { mutateAsync: updateExperience } = useUpdateExperience();
  const { visited, mark } = useVisitedRefuge(refugeId);
  const today = toISODate(new Date());
  const [condition, setCondition] = useState<ConditionLevel | null>((experience?.condition as ConditionLevel | undefined) ?? null);
  const [comment, setComment] = useState(experience?.comment ?? '');
  const [date, setDate] = useState<string | null>(experience ? experience.visited_on?.slice(0, 10) ?? null : today);
  const [dateOpen, setDateOpen] = useState(false);
  const [markVisited, setMarkVisited] = useState(true);
  const [errors, setErrors] = useState<{ condition?: string | null; comment?: string | null }>({});

  const validate = () => {
    const next = { condition: condition === null ? t('experience.form.conditionRequired') : null, comment: comment.trim() ? null : t('experience.form.commentRequired') };
    setErrors(next);
    return !next.condition && !next.comment;
  };
  const publish = async () => {
    const input = { comment: comment.trim(), condition: condition!, ...(capabilities.visitDates && date ? { visited_on: date } : null) };
    const { files } = picker;
    if (files.length) confirmRightsForSession();
    let queued = false;
    let failed = false;
    if (experience) {
      await updateExperience({ experienceId: experience.id, refugeId, request: input });
      if (files.length) {
        // El text ja s'ha desat: si les fotos fallen es diu, però no és un error de tot el formulari
        const media = await sendMedia({ refugeId, experienceId: experience.id }, files).catch(() => null);
        queued = !!media?.queued;
        failed = !media || media.failed.length > 0;
      }
      // Omplir la data que faltava també la posa al refugi visitat
      if (visited && date && date !== experience.visited_on?.slice(0, 10)) mark(date);
    } else {
      const result = await sendExperience({ refuge_id: refugeId, ...input }, files);
      queued = result.queued;
      failed = result.mediaFailed;
      if (markVisited) mark(date ?? today);
    }
    show(failed ? t('experience.form.mediaFailed') : queued ? queuedText : t(experience ? 'experience.form.updated' : 'experience.form.published'), undefined, failed ? 'warning' : 'done');
  };

  return (
    <Screen testID="experience-form">
      <Header title={t('experience.form.title')} subtitle={refugeName} />
      <Body aboveFooter gap={spacing.s24} padding={styles.body}>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('experience.form.condition')}</Text>
          <ConditionPicker value={condition} onChange={setCondition} />
          {errors.condition ? <Text variant="small" tone="danger" accessibilityRole="alert">{errors.condition}</Text> : null}
        </Column>
        {capabilities.visitDates ? (
          <DisclosureField testID="experience-date" icon="calendar" label={t('experience.form.when')} value={date ? formatLongDate(date, i18n.language) : ''} placeholder={t('experience.form.whenMissing')} open={dateOpen} onToggle={() => setDateOpen(!dateOpen)}>
            <Calendar selected={date ? [date] : []} maxDate={today} onSelect={(day) => { setDate(day); setDateOpen(false); }} />
          </DisclosureField>
        ) : null}
        <Field testID="experience-comment" label={t('experience.form.comment')} area={92} value={comment} onChangeText={setComment} maxLength={COMMENT_MAX} error={errors.comment} hint={t('experience.form.counter', { count: comment.length, max: formatNumber(COMMENT_MAX, i18n.language) })} />
        <Column gap={spacing.s10}>
          <Text variant="card">{t('experience.form.media')}</Text>
          <MediaTiles picker={picker} />
        </Column>
        {!experience ? <CheckRow testID="experience-visited" checked={markVisited} onToggle={() => setMarkVisited(!markVisited)} title={t(markVisited ? 'experience.visited.on' : 'experience.visited.off')} subtitle={t(markVisited ? 'experience.visited.onText' : 'experience.visited.offText')} /> : null}
        <SubmitError />
      </Body>
      <Footer vertical note={picker.files.length ? t('experience.form.rights') : undefined}>
        <SubmitButton
          testID="experience-publish"
          label={t(experience ? 'experience.form.save' : 'experience.form.publish')}
          validate={validate}
          action={publish}
          timeoutMs={picker.files.length ? UPLOAD_TIMEOUT_MS : undefined}
          errorText={(error) => getContentErrorMessage(error, t, 'ds.submitFailed').message}
          onDone={() => navigation.popTo('Refuge', { id: refugeId, section: 'experiences' })}
        />
      </Footer>
    </Screen>
  );
}

/** Explicar com s'ha trobat el refugi, o corregir el que ja s'havia explicat. */
export function ExperienceFormScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ExperienceForm'>>();
  const { refugeId, experienceId } = params;
  const { refuge } = useKnownRefuge(refugeId);
  const { data } = useExperiences(refugeId);
  const experience = experienceId ? data?.find((item) => item.id === experienceId) : undefined;
  // El formulari s'omple un sol cop: s'espera a saber què s'edita
  if (experienceId && !experience) return <Screen><Header title={t('experience.form.title')} subtitle={refuge?.name} /></Screen>;
  return <ExperienceForm refugeId={refugeId} refugeName={refuge?.name ?? ''} experience={experience} />;
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 } });
