import React from 'react';
import { Linking } from 'react-native';
import { Button, Column, Text, spacing, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { isWebLink, siteOf } from '../../../utils/links';
import { groupAppOf } from '../renovationView';

export function GroupButton({ link }: { link?: string | null }) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  if (!isWebLink(link)) return null;
  const app = groupAppOf(link);
  return (
    <Column gap={spacing.s6}>
      <Button testID="open-group" icon="chat" label={app ? t('reform.openGroup', { app }) : t('reform.openGroupPlain')} onPress={() => Linking.openURL(link).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning'))} />
      <Text variant="small" tone="soft" align="center">{t('refugePage.opensAt', { site: siteOf(link) })}</Text>
    </Column>
  );
}
