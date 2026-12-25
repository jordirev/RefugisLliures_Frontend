import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, Column, DisclosureRow, Field, Footer, Header, RadioRow, Row, Rows, Screen, SubmitButton, SubmitError, Text, Photo, radius, spacing, useSnackbar, themed, useThemed } from '../../../design-system';
import { useReportContent } from '../../../hooks/useMediaModerationQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { MediaReportReason } from '../../../models';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { mediaSource } from '../../shared/refugeView';
import { useAuthor } from '../../shared/useAuthor';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { COMMON_REASONS, MORE_REASONS, TEXT_COMMON_REASONS, TEXT_MORE_REASONS, reasonKey } from '../reportReasons';

const DETAILS_MAX = 1000;
const ERROR_KEYS: Record<string, string> = { own_media: 'own', own_content: 'own', already_reported: 'already', not_found: 'gone' };

/** Denunciar una foto, una experiència, un dubte o una resposta. */
export function ReportScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Report'>>();
  const { target, id, refugeId } = params;
  const { show } = useSnackbar();
  const { refuge } = useKnownRefuge(refugeId);
  const photo = target === 'media' ? refuge?.images_metadata?.find((item) => item.key === id) : undefined;
  const { name } = useAuthor(photo?.creator_uid);
  const { mutateAsync: report } = useReportContent();
  const [reason, setReason] = useState<MediaReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<{ reason?: string | null; details?: string | null }>({});
  const about = target === 'media' ? 'photo' : 'text';
  const options = (reasons: readonly MediaReportReason[]) =>
    reasons.map((value) => <RadioRow key={value} testID={`reason-${value}`} title={t(reasonKey(value, about))} selected={reason === value} onPress={() => { setReason(value); setErrors({}); }} />);
  const validate = () => {
    const next = { reason: reason ? null : t('report.errors.reason'), details: reason === 'other' && !details.trim() ? t('report.errors.details') : null };
    setErrors(next);
    return !next.reason && !next.details;
  };
  return (
    <Screen testID="report-screen">
      <Header title={t(`report.title.${target}`)} />
      <Body aboveFooter gap={spacing.s16} padding={styles.body}>
        {photo ? (
          <Row gap={spacing.s14}>
            <Photo source={mediaSource(photo)} style={styles.photo} />
            <Column flex={1} gap={1}><Text weight="semibold">{t('report.subject.media', { name })}</Text>{refuge ? <Text variant="small" tone="soft">{refuge.name}</Text> : null}</Column>
          </Row>
        ) : null}
        <Column gap={spacing.s10}>
          <Text variant="card">{t('report.what')}</Text>
          <Card>
            <Rows>
              {options(about === 'photo' ? COMMON_REASONS : TEXT_COMMON_REASONS)}
              <DisclosureRow testID="more-reasons" more title={t('report.more')}><Rows>{options(about === 'photo' ? MORE_REASONS : TEXT_MORE_REASONS)}</Rows></DisclosureRow>
            </Rows>
          </Card>
          {errors.reason ? <Text variant="small" tone="danger" accessibilityRole="alert">{errors.reason}</Text> : null}
        </Column>
        <Field testID="report-details" label={t('report.details')} optional={reason !== 'other'} area={66} maxLength={DETAILS_MAX} placeholder={about === 'photo' ? t('report.detailsPlaceholder') : undefined} value={details} onChangeText={setDetails} error={errors.details} />
        <SubmitError />
      </Body>
      <Footer vertical note={t('report.faith')}>
        <SubmitButton
          testID="report-submit"
          label={t('report.submit')}
          validate={validate}
          action={() => report({ target, id, refugeId, reason: reason!, details: details.trim() || undefined })}
          errorText={(error) => (ERROR_KEYS[error?.code] ? t(`report.errors.${ERROR_KEYS[error.code]}`) : getContentErrorMessage(error, t, 'ds.submitFailed').message)}
          onDone={() => { show(t('report.sent')); navigation.goBack(); }}
        />
      </Footer>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s10, paddingBottom: spacing.s8 },
  photo: { width: 72, height: 72, borderRadius: radius.thumb, backgroundColor: colors.track },
}));
