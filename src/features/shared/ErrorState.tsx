import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Column, EmptyState, spacing } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { serverStatus } from '../../services/serverStatus';
import { useIsOffline } from './useConnectivity';
import { useServerState } from './useServerState';

/**
 * Què no s'ha carregat i com tornar-ho a provar. Diu si és que no hi ha connexió, si el servidor no respon o si només ha fallat això.
 * Ocupa tota la pantalla. Amb `inList` només és el missatge, i el lloc el decideix la llista.
 */
export function ErrorState({ title, onRetry, inList = false }: { title: string; onRetry: () => void; inList?: boolean }) {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  const server = useServerState();
  useEffect(() => serverStatus.suspect(), []);
  const reason = isOffline ? 'state.errorOffline' : server === 'down' ? 'state.errorText' : 'state.errorOther';
  const message = (
    <EmptyState icon={{ name: 'warning', tone: 'danger' }} title={title} text={t(reason)}>
      <Button testID="error-retry" label={t('ds.retry')} onPress={onRetry} />
    </EmptyState>
  );
  if (inList) return message;
  return (
    <Column flex={1} style={styles.host}>
      <View style={styles.before} />
      {message}
      <View style={styles.after} />
    </Column>
  );
}

const styles = StyleSheet.create({
  host: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: spacing.s24, paddingVertical: spacing.s8 },
  before: { flex: 1 },
  after: { flex: 2 },
});
