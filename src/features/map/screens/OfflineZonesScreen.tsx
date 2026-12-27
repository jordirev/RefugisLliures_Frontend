import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Column, Header, IconButton, Note, Row, Screen, Text, layout, radius, shadows, spacing, themed, useScreenInsets, useSnackbar, useThemed } from '../../../design-system';
import { contains, MAP_ZONES, zoneAt } from '../../../config/mapZones';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatDay } from '../../../utils/dates';
import { Attribution } from '../components/MapOverlay';
import { ZoneMap } from '../components/ZoneMap';
import { useExplorer } from '../ExplorerContext';
import { useObstacle } from '../../shared/useDownloads';
import type { MapArea } from '../mapDocument';
import { estimatedMb, useOfflineMap } from '../offlineMap';

/** Tria quin tros de mapa es baixa: es toca al mapa, o s'hi va amb les fletxes. */
export function OfflineZonesScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { bottom } = useScreenInsets();
  const { all, layer, isOffline, userLocation } = useExplorer();
  const { zones, current, queue, failed, minutesLeft, download, stop, remove } = useOfflineMap();
  const obstacle = useObstacle('state.errorOffline');
  const { show } = useSnackbar();
  const [selected, setSelected] = useState(() => (userLocation ? zoneAt(userLocation.latitude, userLocation.longitude)?.id : undefined) ?? null);
  const [panel, setPanel] = useState(200);

  const areas = useMemo<MapArea[]>(
    () => MAP_ZONES.map(({ id, name, bounds }) => ({ id, name, bounds, state: zones[id]?.isComplete ? 'ready' : id === current || queue.includes(id) ? 'busy' : 'none' })),
    [zones, current, queue],
  );
  const index = MAP_ZONES.findIndex(({ id }) => id === selected);
  const zone = MAP_ZONES[index];
  const step = (by: number) => setSelected(MAP_ZONES[(index + by + MAP_ZONES.length) % MAP_ZONES.length].id);
  const count = useMemo(() => (zone ? all.filter(({ coord }) => coord && contains(zone.bounds, coord.lat, coord.long)).length : 0), [all, zone]);

  const status = zone ? zones[zone.id] : undefined;
  const isCurrent = !!zone && zone.id === current;
  const isWaiting = !!zone && queue.includes(zone.id);
  const percent = Math.floor((status?.progress ?? 0) * 100);
  const summary = () => {
    if (isWaiting) return t('layers.waiting');
    if (isCurrent) return minutesLeft === null ? t('layers.progress', { percent }) : t('layers.progressLeft', { percent, count: minutesLeft });
    if (status?.needsRefuges) return t('layers.needsRefuges', { percent });
    if (status?.isComplete) return t('layers.ready', { date: status.downloadedAt ? formatDay(status.downloadedAt.slice(0, 10), i18n.language) : '', size: Math.round(status.sizeMb) });
    if (status) return t('layers.partial', { percent });
    return t('layers.size', { size: estimatedMb(zone.id, count) });
  };
  const begin = (id: string) => {
    if (obstacle) show(obstacle, undefined, 'warning');
    else void download(id);
  };
  const isWhole = !!status?.isComplete && !status.needsRefuges;
  const action = () => {
    if (isCurrent || isWaiting) return <Button testID="offline-stop" kind="secondary" label={t('layers.stop')} onPress={() => stop(zone.id)} />;
    if (isWhole) return <Button testID="offline-delete" kind="dangerSoft" icon="trash" label={t('layers.delete')} onPress={() => remove(zone.id)} />;
    const start = <Button testID="offline-download" icon="download" label={t(status ? 'layers.resume' : 'layers.download')} onPress={() => begin(zone.id)} style={styles.fill} />;
    if (!status) return <Row>{start}</Row>;
    return <Row gap={spacing.s8}>{start}<IconButton testID="offline-delete" icon="trash" look="soft" label={t('layers.delete')} onPress={() => remove(zone.id)} /></Row>;
  };
  return (
    <Screen testID="offline-zones">
      <Header title={t('layers.zones')} />
      <View style={styles.fill}>
        <ZoneMap areas={areas} selected={selected} onSelect={setSelected} layer={isOffline ? 'offline' : layer} covered={panel} />
        <View style={[styles.credit, { bottom: bottom + panel + spacing.s20 }]}><Attribution layer={isOffline ? 'topo' : layer} /></View>
        <View style={[styles.panel, { bottom: bottom + spacing.s12 }]} onLayout={({ nativeEvent }) => setPanel(Math.round(nativeEvent.layout.height))}>
          {zone ? (
            <Column gap={spacing.s14}>
              <Row gap={spacing.s4}>
                <IconButton testID="zone-previous" icon="chevronLeft" label={t('layers.previousZone')} onPress={() => step(-1)} />
                <Column flex={1} gap={1}>
                  <Text variant="card" align="center" testID="zone-name">{zone.name}</Text>
                  <Text variant="small" tone="soft" align="center">{t('layers.zoneRefuges', { count })}</Text>
                </Column>
                <IconButton testID="zone-next" icon="chevronRight" label={t('layers.nextZone')} onPress={() => step(1)} />
              </Row>
              {status && (isCurrent || !isWhole) ? <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}><View style={[styles.progress, { width: `${percent}%` }]} /></View> : null}
              <Text variant="small" weight="medium" numeric align="center" testID="offline-summary">{summary()}</Text>
              {status ? null : <Text variant="small" tone="soft" align="center">{t('layers.contents')}</Text>}
              {failed === zone.id ? <Note kind="error" text={t('layers.failed')} /> : null}
              {action()}
            </Column>
          ) : (
            <Row gap={spacing.s8}>
              <Text style={styles.fill}>{t('layers.pickZone')}</Text>
              <IconButton testID="zone-next" icon="chevronRight" label={t('layers.nextZone')} onPress={() => step(1)} />
            </Row>
          )}
        </View>
      </View>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  fill: { flex: 1 },
  credit: { position: 'absolute', left: spacing.s10, right: spacing.s10, flexDirection: 'row' },
  panel: { position: 'absolute', left: layout.gutter, right: layout.gutter, maxWidth: 480, alignSelf: 'center', padding: spacing.s16, borderRadius: radius.card, backgroundColor: colors.surface, boxShadow: shadows.high },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  progress: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
}));
