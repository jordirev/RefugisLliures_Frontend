import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Button, EmptyState, spacing } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { serverStatus } from '../../services/serverStatus';
import { useIsOffline } from './useConnectivity';
import { useServerState } from './useServerState';
import { UpperThird } from './UpperThird';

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
  return <UpperThird style={styles.host}>{message}</UpperThird>;
}

const styles = StyleSheet.create({
  host: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: spacing.s24, paddingVertical: spacing.s8 },
});
