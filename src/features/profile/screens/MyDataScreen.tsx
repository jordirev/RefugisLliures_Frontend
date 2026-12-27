import React from 'react';
import { StyleSheet } from 'react-native';
import { useAuth } from '../../../contexts/AuthContext';
import { Body, Button, Footer, Header, Screen, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useDataDownload } from '../useDataDownload';

export function MyDataScreen() {
  const { t } = useTranslation();
  const { firebaseUser } = useAuth();
  const { downloading, download } = useDataDownload(firebaseUser?.uid ?? '');
  return (
    <Screen testID="my-data-screen">
      <Header title={t('prefs.downloadData')} />
      <Body aboveFooter gap={spacing.s12} padding={styles.body}>
        <Text>{t('myData.intro')}</Text>
        <Text variant="small" tone="soft">{t('myData.jsonText')}</Text>
      </Body>
      <Footer vertical>
        <Button testID="download-pdf" icon="download" label={t('myData.pdf')} busy={downloading === 'pdf'} disabled={!!downloading} onPress={() => download('pdf')} />
        <Button testID="download-json" kind="secondary" label={t('myData.json')} busy={downloading === 'json'} disabled={!!downloading} onPress={() => download('json')} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
