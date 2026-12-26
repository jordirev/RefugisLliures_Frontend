import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Column, EmptyState, spacing } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { useIsOffline } from './useConnectivity';

/** El servidor ha fallat, o no hi ha connexió: què no s'ha carregat i com tornar-ho a provar. */
export function ErrorState({ title, onRetry }: { title: string; onRetry: () => void }) {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  return (
    <Column flex={1} style={styles.host}>
      <View style={styles.before} />
      <EmptyState icon={{ name: 'warning', tone: 'danger' }} title={title} text={t(isOffline ? 'state.errorOffline' : 'state.errorText')}>
        <Button testID="error-retry" label={t('ds.retry')} onPress={onRetry} />
      </EmptyState>
      <View style={styles.after} />
    </Column>
  );
}

const styles = StyleSheet.create({
  host: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: spacing.s24, paddingVertical: spacing.s8 },
  before: { flex: 1 },
  after: { flex: 2 },
});
