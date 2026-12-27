import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Body, Button, Card, Column, EmptyState, Header, Note, Rows, Screen, Skeleton, SwitchRow, Text, radius, spacing, useSnackbar } from '../../../design-system';
import { useNotificationSettings, usePushPermission, useUpdateNotificationSettings } from '../../../hooks/usePush';
import { useTranslation } from '../../../hooks/useTranslation';
import { NOTIFICATION_KINDS } from '../../../models';
import { useReload } from '../../shared/useReload';

function PermissionNote() {
  const { t } = useTranslation();
  const { permission, ask } = usePushPermission();
  if (!permission || permission === 'granted') return null;
  const canAsk = permission === 'askable';
  return (
    <Column gap={spacing.s10}>
      <Note kind="warning" title={t('notifications.offTitle')} text={t(canAsk ? 'notifications.offText' : 'notifications.blockedText')} />
      <Button testID="allow-notifications" label={t(canAsk ? 'notifications.allow' : 'notifications.openSettings')} onPress={() => { if (canAsk) void ask(); else void Linking.openSettings(); }} />
    </Column>
  );
}

export function NotificationsScreen() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { data: settings, isLoading } = useNotificationSettings();
  const { mutate: update } = useUpdateNotificationSettings();
  const reload = useReload(['users']);
  return (
    <Screen testID="notifications-screen">
      <Header title={t('notifications.title')} />
      <Body reload={reload} gap={spacing.s14} padding={styles.body}>
        <PermissionNote />
        {isLoading ? <Skeleton width="100%" height={380} rounded={radius.card} /> : null}
        {!isLoading && !settings ? <EmptyState icon={{ name: 'bell', tone: 'accent' }} title={t('notifications.failed')} text={t('notifications.failedText')} /> : null}
        {settings ? (
          <>
            <Card>
              <Rows>
                {NOTIFICATION_KINDS.map((kind) => (
                  <SwitchRow
                    key={kind}
                    testID={`notify-${kind}`}
                    title={t(`notifications.kinds.${kind}.title`)}
                    subtitle={t(`notifications.kinds.${kind}.text`)}
                    on={settings[kind]}
                    onToggle={() => update({ [kind]: !settings[kind] }, { onError: () => show(t('ds.submitFailed'), undefined, 'warning') })}
                  />
                ))}
              </Rows>
            </Card>
            <Text variant="small" tone="soft">{t('notifications.note')}</Text>
          </>
        ) : null}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
