import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Button, EmptyState, spacing, useFooterSpace } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { serverStatus } from '../../services/serverStatus';
import { useIsOffline } from './useConnectivity';
import { useServerState } from './useServerState';
import { UpperThird } from './UpperThird';

export function ErrorState({ title, onRetry, inList = false }: { title: string; onRetry: () => void; inList?: boolean }) {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  const server = useServerState();
  const footer = useFooterSpace();
  useEffect(() => serverStatus.suspect(), []);
  const reason = isOffline ? 'state.errorOffline' : server === 'down' ? 'state.errorText' : 'state.errorOther';
  const message = (
    <EmptyState icon={{ name: 'warning', tone: 'danger' }} title={title} text={t(reason)}>
      <Button testID="error-retry" label={t('ds.retry')} onPress={onRetry} />
    </EmptyState>
  );
  if (inList) return message;
  return <UpperThird style={[styles.host, { paddingBottom: spacing.s8 + footer }]}>{message}</UpperThird>;
}

const styles = StyleSheet.create({
  host: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: spacing.s24, paddingVertical: spacing.s8 },
});
