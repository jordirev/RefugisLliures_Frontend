import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { TabParamList } from '../../shell/navigation/types';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { Body, Button, Card, Caret, Column, EmptyState, Fold, IconButton, LargeHeader, Press, Row, Screen, SkeletonCards, SwipeTabs, Text, TextAction, duration, spacing, useSnackbar, themed, useThemed } from '../../design-system';
import { MAP_ZONES } from '../../config/mapZones';
import { useTranslation } from '../../hooks/useTranslation';
import type { Location } from '../../models';
import { downloadRepository, type RefugeCopy } from '../../repositories';
import { formatDay, localDay } from '../../utils/dates';
import { formatAltitude } from '../../utils/numbers';
import { useIsCutOff } from '../shared/useConnectivity';
import { useDownload, useDownloads, useRefreshDownloads } from '../shared/useDownloads';
import { useReload } from '../shared/useReload';
import { ErrorState } from '../shared/ErrorState';
import { RefugeListItem } from '../shared/RefugeListItem';
import { kindOf } from '../shared/refugeView';
import { useRestoreSaved } from '../shared/useSavedRefuge';
import { useSavedLists, type SavedList } from './useSavedLists';

const LISTS: readonly SavedList[] = downloadRepository.isAvailable ? ['favourites', 'visited', 'downloaded'] : ['favourites', 'visited'];
const leave = FadeOut.duration(duration.fold).reduceMotion(ReduceMotion.System);
const FILL = { flex: 1 };
const settle = LinearTransition.duration(duration.fold).reduceMotion(ReduceMotion.System);

function Favourite({ refuge, visit, onOpen, onRestore }: { refuge: Location; visit?: string; onOpen: (id: string) => void; onRestore: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const closed = kindOf(refuge.type) === 'closed';
  return (
    <RefugeListItem
      refuge={refuge}
      withHeart
      extra={visit ? t('saved.goingOn', { date: formatDay(visit, i18n.language) }) : closed ? t('saved.closed') : undefined}
      extraTone={visit ? 'accent' : 'danger'}
      onPress={onOpen}
      onRemoved={() => show(t('saved.removed', { name: refuge.name }), () => onRestore(refuge.id))}
    />
  );
}

/** Una còpia: es pot tornar a baixar, per si ha canviat, o treure del telèfon. */
function DownloadedCard({ copy: { refuge, savedAt }, busy, onOpen, onRemove }: { copy: RefugeCopy; busy: boolean; onOpen: (id: string) => void; onRemove: (refuge: Location) => void }) {
  const { t, i18n } = useTranslation();
  const { refresh, isDownloading } = useDownload(refuge);
  return (
    <RefugeListItem
      refuge={refuge}
      extra={t('downloads.savedText', { date: formatDay(localDay(savedAt), i18n.language) })}
      onPress={onOpen}
      right={
        <Column>
          <IconButton testID={`refresh-download-${refuge.id}`} icon="refresh" label={t('downloads.refresh', { name: refuge.name })} busy={isDownloading} disabled={busy} onPress={refresh} />
          <IconButton testID={`remove-download-${refuge.id}`} icon="trash" label={t('downloads.remove', { name: refuge.name })} onPress={() => onRemove(refuge)} />
        </Column>
      }
    />
  );
}

/** Els refugis baixats amb una zona. Es treuen tots alhora des del mapa de zones, o d'un en un des d'aquí. */
function DownloadedZone({ name, copies, busy, onOpen, onRemove }: { name: string; copies: readonly RefugeCopy[]; busy: boolean; onOpen: (id: string) => void; onRemove: (refuge: Location) => void }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = React.useState(false);
  const count = t('layers.zoneRefuges', { count: copies.length });
  return (
    <Column gap={spacing.s8}>
      <Card>
        <Press testID={`downloaded-zone-${copies[0].zoneId}`} feedback="fade" accessibilityLabel={`${name}, ${count}`} accessibilityState={{ expanded: isOpen }} onPress={() => setIsOpen(!isOpen)} style={styles.zone}>
          <Column flex={1} gap={1}><Text weight="medium">{name}</Text><Text variant="small" tone="soft">{count}</Text></Column>
          <Caret open={isOpen} />
        </Press>
      </Card>
      <Fold lazy open={isOpen} gap={spacing.s8}>
        <Column gap={spacing.s8}>{copies.map((copy) => <DownloadedCard key={copy.refuge.id} copy={copy} busy={busy} onOpen={onOpen} onRemove={onRemove} />)}</Column>
      </Fold>
    </Column>
  );
}

function DownloadedList({ copies, limit, onOpen, onRemove }: { copies: readonly RefugeCopy[]; limit: number; onOpen: (id: string) => void; onRemove: (refuge: Location) => void }) {
  const { t } = useTranslation();
  const { isRefreshing, refresh } = useRefreshDownloads(copies);
  const { alone, zones } = React.useMemo(() => ({
    alone: copies.filter((copy) => !copy.zoneId),
    zones: MAP_ZONES.map(({ id, name }) => ({ id, name, copies: copies.filter((copy) => copy.zoneId === id).sort((a, b) => a.refuge.name.localeCompare(b.refuge.name)) })).filter((zone) => zone.copies.length),
  }), [copies]);
  return (
    <>
      <Row gap={spacing.s8}>
        <Text variant="small" tone="soft" numeric style={FILL}>{alone.length ? t('downloads.count', { used: alone.length, max: limit }) : ''}</Text>
        <TextAction testID="refresh-downloads" icon="refresh" label={t(isRefreshing ? 'downloads.updating' : 'downloads.refreshAll')} onPress={refresh} />
      </Row>
      {zones.map((zone) => <DownloadedZone key={zone.id} name={zone.name} copies={zone.copies} busy={isRefreshing} onOpen={onOpen} onRemove={onRemove} />)}
      {alone.map((copy) => <Animated.View key={copy.refuge.id} exiting={leave} layout={settle}><DownloadedCard copy={copy} busy={isRefreshing} onOpen={onOpen} onRemove={onRemove} /></Animated.View>)}
    </>
  );
}

function VisitedSummary({ count, highest }: { count: number; highest: number | null }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  return (
    <Card>
      <Row align="stretch">
        <Column flex={1} style={styles.stat}><Text variant="figure" numeric>{count}</Text><Text variant="small" tone="soft">{t('saved.visitedCount', { count })}</Text></Column>
        {highest !== null ? <Column flex={1} style={[styles.stat, styles.divided]}><Text variant="figure" numeric>{formatAltitude(highest, i18n.language)}</Text><Text variant="small" tone="soft">{t('saved.highest')}</Text></Column> : null}
      </Row>
    </Card>
  );
}

/** Els missatges d'una llista sense res, al mig del que queda de pantalla. */
const Centred = ({ children }: { children: React.ReactNode }) => <Column style={centred}>{children}</Column>;
const centred = { flexGrow: 1, justifyContent: 'center' } as const;

export function SavedScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Saved'>>();
  const downloads = useDownloads();
  // Sense connexió només es poden obrir els baixats: són els primers que es veuen
  const offline = useIsCutOff();
  const [hadCopies, setHadCopies] = React.useState(false);
  if (downloads.copies.length && !hadCopies) setHadCopies(true); // En treure l'últim no s'ha de saltar a una altra llista
  const list: SavedList = params?.list ?? (offline && hadCopies ? 'downloaded' : 'favourites');
  const { favourites, visited, nextVisit, failed, again, reloadKeys } = useSavedLists(list);
  const reload = useReload(...reloadKeys);
  const open = React.useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const openMap = () => navigation.navigate('Tabs', { screen: 'Map' });
  const restore = useRestoreSaved();
  const choose = (next: SavedList) => navigation.navigate('Tabs', { screen: 'Saved', params: { list: next } });

  const content = (kind: SavedList) => {
    if (kind === 'downloaded') {
      if (downloads.isLoading) return <SkeletonCards count={4} />;
      if (downloads.copies.length) {
        return <DownloadedList copies={downloads.copies} limit={downloads.limit} onOpen={open} onRemove={downloads.remove} />;
      }
      return (
        <Centred>
          <EmptyState icon={{ name: 'download', tone: 'accent' }} title={t('downloads.emptyTitle')} text={t('downloads.emptyText')}>
            <Button testID="downloads-open-map" icon="map" label={t('saved.openMap')} onPress={openMap} />
          </EmptyState>
        </Centred>
      );
    }
    const isFavourites = kind === 'favourites';
    const query = isFavourites ? favourites : visited;
    if (failed && kind === list) return <Centred><ErrorState inList title={t('state.errorSaved')} onRetry={again} /></Centred>;
    if (query.isUnknown) return <SkeletonCards count={4} />;
    if (isFavourites ? !favourites.items.length : !visited.count) {
      return (
        <Centred>
          <EmptyState image={require('../../assets/images/refuge-types/orri.jpg')} title={t(isFavourites ? 'saved.emptyTitle' : 'saved.visitedEmptyTitle')} text={t(isFavourites ? 'saved.emptyText' : 'saved.visitedEmptyText')}>
            <Button testID="saved-open-map" icon="map" label={t('saved.openMap')} onPress={openMap} />
          </EmptyState>
        </Centred>
      );
    }
    if (isFavourites) {
      return favourites.items.map((refuge) => (
        <Animated.View key={refuge.id} exiting={leave} layout={settle}><Favourite refuge={refuge} visit={nextVisit.get(refuge.id)} onOpen={open} onRestore={restore} /></Animated.View>
      ));
    }
    return (
      <>
        {/* Només amb els baixats, el total i el més alt serien falsos */}
        {visited.data ? <VisitedSummary count={visited.count} highest={visited.highest} /> : null}
        {visited.years.map(({ year, items }) => (
          <Column key={year ?? 'none'} gap={spacing.s8}>
            {/* Sense cap data, l'agrupació no diu res i no surt */}
            {year || visited.years.length > 1 ? <Text variant="card" style={styles.year}>{year ?? t('saved.undated')}</Text> : null}
            {items.map(({ refuge, visited_on: date }) => <RefugeListItem key={refuge.id} refuge={refuge} extra={date ? formatDay(date, i18n.language) : undefined} onPress={open} />)}
          </Column>
        ))}
      </>
    );
  };

  return (
    <Screen testID="saved-screen">
      <LargeHeader title={t('saved.title')} />
      <SwipeTabs testID="saved-list" value={list} onChange={choose} options={LISTS.map((value) => ({ value, label: t(value === 'downloaded' ? 'downloads.title' : `saved.${value}`) }))}>
        {LISTS.map((kind) => <Body key={kind} testID="saved-scroll" reload={reload} gap={spacing.s8} padding={styles.body} tabBar>{content(kind)}</Body>)}
      </SwipeTabs>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s4 },
  zone: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s10, paddingHorizontal: spacing.s16 },
  stat: { paddingVertical: spacing.s14, paddingHorizontal: spacing.s16 },
  divided: { borderLeftWidth: 1, borderLeftColor: colors.line },
  year: { marginTop: spacing.s14, marginBottom: spacing.s2 },
}));
