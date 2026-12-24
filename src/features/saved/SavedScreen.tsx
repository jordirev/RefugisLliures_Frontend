import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { TabParamList } from '../../shell/navigation/types';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { Body, Button, Card, Column, EmptyState, LargeHeader, Row, Screen, SegmentedControl, SkeletonCards, SwipePages, Text, duration, layout, spacing, useSnackbar, themed, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { Location } from '../../models';
import { formatDay } from '../../utils/dates';
import { formatAltitude } from '../../utils/numbers';
import { useReload } from '../shared/useReload';
import { ErrorState } from '../shared/ErrorState';
import { RefugeListItem } from '../shared/RefugeListItem';
import { kindOf } from '../shared/refugeView';
import { useRestoreSaved } from '../shared/useSavedRefuge';
import { useSavedLists } from './useSavedLists';

type SavedList = 'favourites' | 'visited';
const LISTS: readonly SavedList[] = ['favourites', 'visited'];
const leave = FadeOut.duration(duration.fold).reduceMotion(ReduceMotion.System);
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

export function SavedScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Saved'>>();
  const list: SavedList = params?.list ?? 'favourites';
  const { favourites, visited, nextVisit } = useSavedLists();
  const reload = useReload(['users'], ['refugeVisits', 'user']);
  const open = React.useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const openMap = () => navigation.navigate('Tabs', { screen: 'Map' });
  const restore = useRestoreSaved();
  const choose = (next: SavedList) => navigation.navigate('Tabs', { screen: 'Saved', params: { list: next } });

  const content = (kind: SavedList) => {
    const isFavourites = kind === 'favourites';
    const query = isFavourites ? favourites : visited;
    if (query.isError && !query.data) return <ErrorState title={t('state.errorSaved')} onRetry={query.refetch} />;
    if (query.isLoading) return <SkeletonCards count={4} />;
    if (isFavourites ? !favourites.items.length : !visited.count) {
      return (
        <EmptyState image={require('../../assets/images/refuge-types/orri.jpg')} title={t(isFavourites ? 'saved.emptyTitle' : 'saved.visitedEmptyTitle')} text={t(isFavourites ? 'saved.emptyText' : 'saved.visitedEmptyText')}>
          <Button testID="saved-open-map" icon="map" label={t('saved.openMap')} onPress={openMap} />
        </EmptyState>
      );
    }
    if (isFavourites) {
      return favourites.items.map((refuge) => (
        <Animated.View key={refuge.id} exiting={leave} layout={settle}><Favourite refuge={refuge} visit={nextVisit.get(refuge.id)} onOpen={open} onRestore={restore} /></Animated.View>
      ));
    }
    return (
      <>
        <VisitedSummary count={visited.count} highest={visited.highest} />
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
      <View style={styles.segments}>
        <SegmentedControl testID="saved-list" value={list} onChange={choose} options={LISTS.map((value) => ({ value, label: t(`saved.${value}`) }))} />
      </View>
      <SwipePages index={LISTS.indexOf(list)} onChange={(index) => choose(LISTS[index])}>
        {LISTS.map((kind) => <Body key={kind} testID="saved-scroll" reload={reload} gap={spacing.s8} padding={styles.body} tabBar>{content(kind)}</Body>)}
      </SwipePages>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  segments: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: spacing.s12 },
  body: { paddingTop: spacing.s4 },
  stat: { paddingVertical: spacing.s14, paddingHorizontal: spacing.s16 },
  divided: { borderLeftWidth: 1, borderLeftColor: colors.line },
  year: { marginTop: spacing.s14, marginBottom: spacing.s2 },
}));
