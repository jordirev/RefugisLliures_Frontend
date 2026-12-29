import React from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Card, Column, DisclosureRow, Footer, Header, Icon, Row, Screen, SubmitButton, SubmitError, Text, spacing, useColors } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { MediaTiles } from '../../shared/MediaTiles';
import { useMediaPicker } from '../../shared/useMediaPicker';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { usePublishMedia } from '../../shared/usePublishMedia';

const RULES = ['rule1', 'rule2', 'rule3', 'rule4'] as const;

export function UploadPhotosScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'UploadPhotos'>>();
  const { refugeId, renovationId } = params;
  const { refuge } = useKnownRefuge(refugeId);
  const picker = useMediaPicker();
  const { publish, note, timeoutMs, errorText } = usePublishMedia({ refugeId, renovationId }, picker.files);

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
      <Footer vertical note={note}>
        <SubmitButton
          testID="upload-submit"
          label={t('photo.upload.submit')}
          disabled={!picker.files.length || picker.isPreparing}
          action={publish}
          timeoutMs={timeoutMs}
          errorText={errorText}
          onDone={() => (renovationId ? navigation.popTo('Renovation', { id: renovationId }) : navigation.popTo('Refuge', { id: refugeId, section: 'photos' }))}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, body: { paddingTop: spacing.s14 }, rules: { paddingHorizontal: spacing.s16, paddingTop: spacing.s4, paddingBottom: spacing.s16 } });
