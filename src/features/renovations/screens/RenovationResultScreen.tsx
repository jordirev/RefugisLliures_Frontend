import React, { useEffect, useState } from 'react';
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
import { DESCRIPTION_MAX, descriptionOf, isOver } from '../renovationView';
import { useRenovationDetail } from '../useRenovationDetail';

function RenovationResult({ renovation }: { renovation: Renovation }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { mutateAsync: update } = useUpdateRenovation();
  const { step, previous, goTo, leave, leaving, sending } = useFormSteps();
  const [description, setDescription] = useState(renovation.description);
  const picker = useMediaPicker();
  const { publish, note, ...sendOptions } = usePublishMedia({ refugeId: renovation.refuge_id, renovationId: renovation.id }, picker.files);

  const saveText = async () => {
    const text = description.trim();
    if (text && text !== renovation.description) await update({ id: renovation.id, updates: { description: text } });
  };
  const send = async () => {
    sending.current = true;
    try {
      if (picker.files.length) await publish();
    } finally {
      sending.current = false;
    }
  };
  const done = () => {
    leaving.current = true;
    navigation.popTo('Renovation', { id: renovation.id });
  };

  return (
    <>
      <Header title={t('reform.finishDone')} backIcon="close" backLabel={t('newRefuge.close')} onBack={leave} />
      <Steps current={step} from={previous} steps={[{ label: t('reform.whatDone'), onPress: () => goTo(0) }, { label: t('reform.photos') }]} />
      <Body aboveFooter key={step} gap={spacing.s20} padding={styles.body}>
        {step === 0 ? (
          <>
            <Text tone="soft">{t('reform.resultWhat')}</Text>
            <Field testID="result-what" label={t('reform.whatDone')} optional area={140} value={description} onChangeText={setDescription} maxLength={DESCRIPTION_MAX} placeholder={descriptionOf(renovation) ?? undefined} hint={t('experience.form.counter', { count: description.length, max: formatNumber(DESCRIPTION_MAX, i18n.language) })} />
          </>
        ) : (
          <>
            <Column gap={spacing.s4}><Text variant="section">{t('reform.photos')}<Text variant="small" tone="soft">{` ${t('ds.optional')}`}</Text></Text><Text tone="soft">{t('reform.resultPhotos')}</Text></Column>
            <MediaTiles picker={picker} />
            {picker.files.length ? <Text variant="small" tone="soft">{t('photo.upload.note')}</Text> : null}
          </>
        )}
        <SubmitError />
      </Body>
      <Footer note={note}>
        {step > 0 ? <View style={styles.back}><Button testID="result-back" kind="secondary" label={t('newRefuge.back')} onPress={() => goTo(0)} /></View> : null}
        <View style={styles.flex}>
          {step === 0
            ? <SubmitButton key="text" testID="result-next" label={t('newRefuge.next')} action={saveText} errorText={(error) => submitErrorText(error, t)} onDone={() => goTo(1)} />
            : <SubmitButton key="photos" testID="result-done" label={t(picker.files.length ? 'photo.upload.submit' : 'reform.resultSkip')} disabled={picker.isPreparing} action={send} {...sendOptions} onDone={done} />}
        </View>
      </Footer>
    </>
  );
}

export function RenovationResultScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RenovationResult'>>();
  const { renovation, role, isError, retry } = useRenovationDetail(params.id);
  const isAllowed = !!renovation && role === 'organiser' && isOver(renovation);
  const isElsewhere = !!renovation && !isAllowed;
  useEffect(() => { if (isElsewhere) navigation.replace('Renovation', { id: params.id }); }, [isElsewhere, navigation, params.id]);
  return (
    <Screen testID="renovation-result">
      {isAllowed ? <RenovationResult renovation={renovation} /> : (
        <>
          <Header title={t('reform.finishDone')} />
          {isError ? <ErrorState title={t('state.errorRenovations')} onRetry={retry} /> : <Body><Skeleton width="100%" height={220} rounded={radius.card} /></Body>}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 }, flex: { flex: 1 }, back: { width: 118 } });
