import React from 'react';
import { Linking } from 'react-native';
import { DangerMark, useSnackbar, type Notice } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { Location } from '../../models';
import { formatAltitude } from '../../utils/numbers';
import { useAvalancheRisk } from '../shared/avalanches';

export function useAvalancheNotice(refuge: Location): Notice | null {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const { zone, inSeason, isError, retry } = useAvalancheRisk(refuge);
  if (isError) return { id: 'avalanche-failed', icon: 'avalanche', title: t('avalanche.failed'), action: { testID: 'avalanche-retry', label: t('ds.retry'), icon: 'refresh', onPress: () => void retry() } };
  if (!inSeason) return null;
  if (!zone) return { id: 'avalanche-outside', icon: 'avalanche', title: t('avalanche.outside'), text: t('avalanche.outsideText') };
  const { level, byAltitude, problems, bulletin_url, provider } = zone;
  const url = bulletin_url ?? provider.url;
  return {
    id: 'avalanche-zone',
    icon: 'avalanche',
    mark: level ? <DangerMark level={level} /> : undefined,
    title: level ? t('avalanche.danger', { level, name: t(`avalanche.level.${level}`) }) : t('avalanche.see'),
    text: [
      byAltitude ? t('avalanche.byAltitude', { above: byAltitude.above, below: byAltitude.below, limit: formatAltitude(byAltitude.limit, i18n.language) }) : '',
      problems.map((problem) => t(`avalanche.problem.${problem}`)).join(', '),
    ].filter(Boolean).join('\n'),
    note: t('avalanche.zoneNote', { zone: zone.name }),
    action: {
      testID: 'avalanche-bulletin',
      label: t(bulletin_url ? 'avalanche.download' : 'avalanche.open', { provider: provider.name }),
      icon: bulletin_url ? 'download' : 'external',
      onPress: () => Linking.openURL(url).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning')),
    },
  };
}
