import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Column, Field, Footer, Header, Screen, Skeleton, Steps, SubmitButton, SubmitError, Text, radius, spacing } from '../../../design-system';
import { useUpdateRenovation } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { formatNumber } from '../../../utils/numbers';
import { ErrorState } from '../../shared/ErrorState';
import { MediaTiles } from '../../shared/MediaTiles';
import { useFormSteps } from '../../shared/useFormSteps';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { usePublishMedia } from '../../shared/usePublishMedia';
import { DESCRIPTION_MAX, descriptionOf, hasStarted, isOver } from '../renovationView';
import { useRenovationDetail } from '../useRenovationDetail';

const TWO_SENDS_MS = 30_000;

function RenovationResult({ renovation, others, finish }: { renovation: Renovation; others: number; finish: () => Promise<void> }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { mutateAsync: update } = useUpdateRenovation();
  const { step, previous, goTo, leave, leaving, sending } = useFormSteps();
  const [description, setDescription] = useState(renovation.description);
  const picker = useMediaPicker();
  const { files } = picker;
  const photos = usePublishMedia({ refugeId: renovation.refuge_id, renovationId: renovation.id }, files);
  const sent = useRef({ text: renovation.description, closed: false, photosFailed: false });
  const isOpen = !isOver(renovation);

  const sendAll = async () => {
    const progress = sent.current;
    progress.photosFailed = false;
    const text = description.trim();
    if (text && text !== progress.text) {
      await update({ id: renovation.id, updates: { description: text } });
      progress.text = text;
    }
    if (isOpen && !progress.closed) {
      await finish();
      progress.closed = true;
    }
    if (!files.length) return;
    try {
      await photos.publish();
    } catch (error) {
      progress.photosFailed = true;
      throw error;
    }
  };
  const send = async () => {
    sending.current = true;
    try {
      await sendAll();
    } finally {
      sending.current = false;
    }
  };
  const errorText = (error: unknown) => (sent.current.photosFailed ? photos.errorText(error) : submitErrorText(error, t));
  const title = t(isOpen ? 'reform.resultTitle' : 'reform.finishDone');
  const done = () => {
    leaving.current = true;
    navigation.popTo('Renovation', { id: renovation.id });
  };

  const note = step > 0 && (files.length > 0 || isOpen) ? (
    <Column gap={spacing.s4}>
      {files.length ? <Text variant="small" tone="soft" align="center">{t('experience.form.rights')}</Text> : null}
      {isOpen ? <Text testID="finish-text" variant="small" tone="soft" align="center">{t('reform.finishText', { count: others })}</Text> : null}
    </Column>
  ) : undefined;

  return (
    <>
      <Header title={title} backIcon="close" backLabel={t('newRefuge.close')} onBack={leave} />
      <Steps current={step} from={previous} steps={[{ label: t('reform.whatDone'), onPress: () => goTo(0) }, { label: t('reform.photos') }]} />
      <Body key={step} gap={spacing.s20} padding={styles.body}>
        {step === 0 ? (
          <Field testID="result-what" label={t('reform.whatDone')} optional area={140} value={description} onChangeText={setDescription} maxLength={DESCRIPTION_MAX} placeholder={descriptionOf(renovation) ?? undefined} hint={t('experience.form.counter', { count: description.length, max: formatNumber(DESCRIPTION_MAX, i18n.language) })} />
        ) : (
          <>
            <Column gap={spacing.s4}><Text variant="section">{t('reform.photos')}<Text variant="small" tone="soft">{` ${t('ds.optional')}`}</Text></Text><Text tone="soft">{t('reform.resultPhotos')}</Text></Column>
            <MediaTiles picker={picker} />
            {files.length ? <Text variant="small" tone="soft">{t('photo.upload.note')}</Text> : null}
          </>
        )}
        <SubmitError />
      </Body>
      <Footer note={photos.note ?? note}>
        {step > 0 ? <View style={styles.back}><Button testID="result-back" kind="secondary" label={t('newRefuge.back')} onPress={() => goTo(0)} /></View> : null}
        <View style={styles.flex}>
          {step === 0
            ? <Button testID="result-next" label={t('newRefuge.next')} onPress={() => goTo(1)} />
            : <SubmitButton testID="result-done" label={t(isOpen ? 'reform.resultTitle' : 'reform.form.save')} disabled={picker.isPreparing} action={send} timeoutMs={files.length ? photos.timeoutMs : TWO_SENDS_MS} errorText={errorText} onDone={done} />}
        </View>
      </Footer>
    </>
  );
}

export function RenovationResultScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RenovationResult'>>();
  const { renovation, people, role, finish, isError, retry } = useRenovationDetail(params.id);
  const isAllowed = !!renovation && role === 'organiser' && hasStarted(renovation);
  const isElsewhere = !!renovation && !isAllowed;
  useEffect(() => { if (isElsewhere) navigation.replace('Renovation', { id: params.id }); }, [isElsewhere, navigation, params.id]);
  return (
    <Screen testID="renovation-result">
      {isAllowed ? <RenovationResult renovation={renovation} others={people.length - 1} finish={finish} /> : (
        <>
          <Header title={t('reform.resultTitle')} />
          {isError ? <ErrorState title={t('state.errorRenovations')} onRetry={retry} /> : <Body><Skeleton width="100%" height={220} rounded={radius.card} /></Body>}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 }, flex: { flex: 1 }, back: { width: 118 } });
