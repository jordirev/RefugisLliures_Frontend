import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { Body, Card, Column, DangerMark, Grid, Header, Icon, KindMarker, Note, Press, Row, Screen, SegmentedControl, SwitchRow, Text, TextAction, breakpoints, radius, spacing, themed, useColors, useThemed, type RefugeKind } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatDay } from '../../../utils/dates';
import { useAvalanches } from '../../shared/avalanches';
import { useExplorer, type MapLayer } from '../ExplorerContext';
import { useOfflineMap } from '../offlineMap';

const LAYERS: readonly { id: MapLayer; name: string; image: number }[] = [
  { id: 'osm', name: 'OpenStreetMap', image: require('../../../assets/images/map-layers/osm.jpg') },
  { id: 'topo', name: 'OpenTopoMap', image: require('../../../assets/images/map-layers/topo.jpg') },
];
const LEGEND: readonly RefugeKind[] = ['open', 'orri', 'shepherd', 'emergency', 'closed'];

function LayerOption({ name, text, image, selected, onPress, testID }: { name: string; text: string; image: number; selected: boolean; onPress: () => void; testID: string }) {
  const styles = useThemed(sheet);
  const { width } = useWindowDimensions();
  return (
    <Press testID={testID} accessibilityRole="radio" accessibilityLabel={`${name}, ${text}`} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.layer, selected ? styles.layerOn : null]}>
      <Image source={image} style={styles.layerImage} contentFit="cover" />
      <Column gap={1} style={styles.layerText}>
        <Text variant={width < breakpoints.compact ? 'small' : 'body'} weight="semibold" tone={selected ? 'accent' : 'default'} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
        <Text variant="small" tone="soft">{text}</Text>
      </Column>
    </Press>
  );
}

function OfflineCard() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { status, downloading, failed, minutesLeft, download, stop, remove } = useOfflineMap();
  const percent = Math.floor((status?.progress ?? 0) * 100);
  const summary = downloading
    ? minutesLeft === null ? t('layers.progress', { percent }) : t('layers.progressLeft', { percent, count: minutesLeft })
    : status?.isComplete
      ? t('layers.ready', { date: status.downloadedAt ? formatDay(status.downloadedAt.slice(0, 10), i18n.language) : '', size: Math.round(status.sizeMb) })
      : t('layers.partial', { percent });
  const action = downloading
    ? <TextAction testID="offline-stop" label={t('layers.stop')} onPress={stop} />
    : status?.isComplete
      ? <TextAction testID="offline-delete" label={t('layers.delete')} tone="danger" onPress={remove} />
      : <TextAction testID="offline-download" label={t(status ? 'layers.resume' : 'layers.download')} onPress={download} />;
  return (
    <>
      <Card padded>
        <Column gap={spacing.s14}>
          <Row gap={spacing.s14}>
            <Icon name="download" size={24} color={colors.accentText} />
            <Column flex={1} gap={1}>
              <Text weight="semibold">{t('layers.whole')}</Text>
              <Text variant="small" tone="soft">{t('layers.wholeText')}</Text>
            </Column>
            {action}
          </Row>
          {status ? (
            <>
              <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}><View style={[styles.progress, { width: `${percent}%` }]} /></View>
              <Text variant="small" weight="medium" numeric testID="offline-summary">{summary}</Text>
            </>
          ) : null}
        </Column>
      </Card>
      {failed ? <Note kind="error" text={t('layers.failed')} /> : null}
      <Text variant="small" tone="soft">{t('layers.note')}</Text>
    </>
  );
}

/** Només surt quan hi ha butlletins vigents: a l'estiu no hi ha res per encendre. */
function AvalancheLayer() {
  const { t } = useTranslation();
  const { showAvalanches, setShowAvalanches } = useExplorer();
  const { zones, inSeason, isError } = useAvalanches();
  if (!inSeason && !(isError && showAvalanches)) return null;
  const providers = [...new Set(zones.map((zone) => zone.provider.name))].join(', ');
  return (
    <Column gap={spacing.s10}>
      <Text variant="card">{t('avalanche.title')}</Text>
      <Card>
        <SwitchRow testID="toggle-avalanches" icon="mountain" title={t('avalanche.layer')} subtitle={t('avalanche.layerText')} on={showAvalanches} onToggle={() => setShowAvalanches(!showAvalanches)} />
      </Card>
      {isError ? <Note kind="warning" text={t('avalanche.failed')} /> : null}
      {showAvalanches && inSeason ? (
        <>
          <Row gap={spacing.s12} wrap>
            {([1, 2, 3, 4, 5] as const).map((level) => <Row key={level} gap={spacing.s6}><DangerMark level={level} size={24} /><Text variant="small" weight="medium">{t(`avalanche.level.${level}`)}</Text></Row>)}
          </Row>
          {zones.some((zone) => !zone.level) ? <Text variant="small" tone="soft">{t('avalanche.unknown')}</Text> : null}
          <Text variant="small" tone="soft">{t('avalanche.layerNote')}</Text>
          <Text variant="small" tone="soft">{t('avalanche.sources', { providers })}</Text>
        </>
      ) : null}
    </Column>
  );
}

export function MapLayersScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { layer, setLayer, representation, setRepresentation } = useExplorer();
  const { isAvailable } = useOfflineMap();
  return (
    <Screen testID="layers-screen">
      <Header title={t('layers.title')} />
      <Body gap={26} padding={styles.body}>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('layers.type')}</Text>
          <Row gap={spacing.s10} align="stretch">
            {LAYERS.map((item) => <LayerOption key={item.id} testID={`layer-${item.id}`} name={item.name} text={t(`layers.${item.id}`)} image={item.image} selected={layer === item.id} onPress={() => setLayer(item.id)} />)}
          </Row>
        </Column>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('layers.display')}</Text>
          <SegmentedControl testID="representation" value={representation} onChange={setRepresentation} options={[{ value: 'cluster', label: t('layers.cluster') }, { value: 'heatmap', label: t('layers.heatmap') }]} />
        </Column>
        <AvalancheLayer />
        <Column gap={spacing.s10}>
          <Text variant="card">{t('layers.legend')}</Text>
          <Card>
            <Grid columns={2} gap={spacing.s12} style={styles.legend}>
              {LEGEND.map((kind) => <Row key={kind} gap={spacing.s10}><KindMarker kind={kind} /><Text variant="small" weight="medium" style={styles.flex}>{t(`kinds.${kind}`)}</Text></Row>)}
              <Row key="group" gap={spacing.s10}><View style={styles.group}><Text variant="small" weight="bold" tone="onBrand" maxFontSizeMultiplier={1}>8</Text></View><Text variant="small" weight="medium" style={styles.flex}>{t('layers.group', { count: 8 })}</Text></Row>
            </Grid>
          </Card>
        </Column>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('layers.offline')}</Text>
          {isAvailable ? <OfflineCard /> : <Note text={t('layers.notHere')} />}
        </Column>
      </Body>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: spacing.s20, paddingTop: spacing.s14 },
  layer: { flex: 1, minWidth: 0, padding: 5, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, margin: 1 },
  layerOn: { borderWidth: 2, borderColor: colors.accent, margin: 0 },
  layerImage: { width: '100%', height: 112, borderRadius: radius.field },
  layerText: { paddingTop: spacing.s10, paddingHorizontal: spacing.s8, paddingBottom: spacing.s8 },
  legend: { paddingVertical: spacing.s14, paddingHorizontal: spacing.s16 },
  group: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.cluster, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  progress: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
}));
