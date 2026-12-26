import React from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Card, Column, DisclosureRow, Footer, Header, Icon, Row, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar, useColors } from '../../../design-system';
import { getFailureReasonKey, getUploadErrorKey, MAX_FILES, UPLOAD_TIMEOUT_MS } from '../../../hooks/useMediaUpload';
import { useTranslation } from '../../../hooks/useTranslation';
import { MediaTiles } from '../../shared/MediaTiles';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useSendMedia } from '../../shared/useSendMedia';
import { useQueuedText } from '../../shared/useUnsent';

const RULES = ['rule1', 'rule2', 'rule3', 'rule4'] as const;

/** Afegir fotos al refugi. Publicar és la declaració de drets: el que es confirma es desplega aquí mateix. */
export function UploadPhotosScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'UploadPhotos'>>();
  const { refugeId } = params;
  const { refuge } = useKnownRefuge(refugeId);
  const { show } = useSnackbar();
  const picker = useMediaPicker();
  const { sendMedia, progress, isUploading } = useSendMedia();
  const queuedText = useQueuedText();

  const publish = async () => {
    const { uploaded, failed, queued } = await sendMedia({ refugeId }, picker.files);
    if (!failed.length) {
      show(queued ? queuedText : t('photo.upload.done', { count: uploaded.length }));
      return;
    }
    const reason = t(getFailureReasonKey(failed[0].reason)).toLowerCase();
    if (!uploaded.length && !queued) throw Object.assign(new Error(reason), { uploadReason: reason });
    show(t('photo.upload.partial', { uploaded: uploaded.length, failed: failed.length, reason }), undefined, 'warning');
  };

  return (
    <Screen testID="upload-screen">
      <Header title={t('photo.upload.title')} subtitle={refuge?.name} />
      <Body aboveFooter gap={spacing.s20} padding={styles.body}>
        <MediaTiles picker={picker} />
        <Card>
          <DisclosureRow testID="upload-rules" icon="info" title={t('photo.upload.rulesTitle')} subtitle={t('photo.upload.rulesText')}>
            <Column gap={spacing.s12} style={styles.rules}>
              {RULES.map((rule) => <Row key={rule} gap={spacing.s12} align="flex-start"><Icon name="check" size={20} color={colors.accentText} strokeWidth={2.4} /><Text style={styles.flex}>{t(`photo.upload.${rule}`)}</Text></Row>)}
            </Column>
          </DisclosureRow>
        </Card>
        <Text variant="small" tone="soft">{t('photo.upload.note')}</Text>
        <SubmitError />
      </Body>
      <Footer vertical note={isUploading && progress > 0 ? t('photo.upload.progress', { percent: Math.round(progress * 100) }) : undefined}>
        <SubmitButton
          testID="upload-submit"
          label={t('photo.upload.submit')}
          disabled={!picker.files.length || picker.isPreparing}
          action={publish}
          timeoutMs={UPLOAD_TIMEOUT_MS}
          errorText={(error) => error?.uploadReason ?? t(getUploadErrorKey(error?.code), { max: MAX_FILES, seconds: 60 })}
          onDone={() => navigation.popTo('Refuge', { id: refugeId, section: 'photos' })}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, body: { paddingTop: spacing.s14 }, rules: { paddingHorizontal: spacing.s16, paddingTop: spacing.s4, paddingBottom: spacing.s16 } });
