import React from 'react';
import { Linking } from 'react-native';
import { Card, Column, DangerMark, ListRow, Text, spacing, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { AvalancheZone, Location } from '../../../models';
import { formatAltitude } from '../../../utils/numbers';
import { useAvalancheRisk } from '../../shared/avalanches';

function ZoneRow({ zone }: { zone: AvalancheZone }) {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const { level, byAltitude, problems, bulletin_url, provider } = zone;
  const url = bulletin_url ?? provider.url;
  const details = [
    byAltitude ? t('avalanche.byAltitude', { above: byAltitude.above, below: byAltitude.below, limit: formatAltitude(byAltitude.limit, i18n.language) }) : '',
    problems.map((problem) => t(`avalanche.problem.${problem}`)).join(', '),
    t(bulletin_url ? 'avalanche.download' : 'avalanche.open', { provider: provider.name }),
  ].filter(Boolean).join('\n');
  return (
    <Column gap={spacing.s8}>
      <Card>
        <ListRow
          testID="avalanche-bulletin"
          leading={level ? <DangerMark level={level} /> : undefined}
          icon="mountain"
          title={level ? t('avalanche.danger', { level, name: t(`avalanche.level.${level}`) }) : t('avalanche.see')}
          subtitle={details}
          right={bulletin_url ? 'download' : 'external'}
          onPress={() => Linking.openURL(url).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning'))}
        />
      </Card>
      <Text variant="small" tone="soft">{t('avalanche.zoneNote', { zone: zone.name })}</Text>
    </Column>
  );
}

/** Perill d'allaus de la zona del refugi. En tocar-lo s'obre el butlletí oficial. Fora de temporada no hi surt res. */
export function AvalancheCard({ refuge }: { refuge: Location }) {
  const { t } = useTranslation();
  const { zone, inSeason, isError, retry } = useAvalancheRisk(refuge);
  // Que no se sàpiga no vol dir que no hi hagi perill: s'ha de dir
  if (isError) return <Card><ListRow testID="avalanche-retry" icon="warning" title={t('avalanche.failed')} subtitle={t('avalanche.failedText')} right={null} onPress={() => void retry()} /></Card>;
  if (!inSeason) return null;
  if (!zone) return <Card><ListRow testID="avalanche-outside" icon="mountain" title={t('avalanche.outside')} subtitle={t('avalanche.outsideText')} right={null} /></Card>;
  return <ZoneRow zone={zone} />;
}
