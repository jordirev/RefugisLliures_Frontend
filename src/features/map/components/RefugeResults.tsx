import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { BottomFade, Body, Button, Column, EmptyState, IconButton, Menu, Row, SegmentedControl, SkeletonCards, Text, TextAction, layout, spacing, useColors, usePullToReload, useScreenInsets, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { formatNumber } from '../../../utils/numbers';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { distanceKm, kindImage, placeOf } from '../../shared/refugeView';
import { useReload } from '../../shared/useReload';
import { useExplorer, type SortBy } from '../ExplorerContext';
import { groupByTown } from '../areas';
import { activeFilters, NO_FILTERS, suggestRemoval } from '../filters';
import { useFilterLabels } from '../useFilterLabels';

function NoResults() {
  const { t } = useTranslation();
  const { all, filters, setFilters } = useExplorer();
  const label = useFilterLabels();
  const { height } = useWindowDimensions();
  const suggestion = suggestRemoval(all, filters);
  const name = suggestion ? label(suggestion.filter, filters) : '';
  return (
    <Body gap={spacing.s20} padding={styles.empty} tabBar>
      <EmptyState
        image={kindImage('orri')}
        imageHeight={height < 640 ? 120 : 230}
        title={t('state.noResults', { count: activeFilters(filters).length })}
        text={suggestion ? t('state.noResultsHint', { name, count: suggestion.count }) : t('state.noResultsNone')}
      >
        {suggestion ? <Button testID="remove-suggested" label={t('state.removeOne', { name })} onPress={() => setFilters(suggestion.filter.without)} /> : null}
        <Button testID="clear-filters" kind="secondary" label={t('state.clearAll')} onPress={() => setFilters(NO_FILTERS)} />
      </EmptyState>
    </Body>
  );
}

const SORTS: readonly SortBy[] = ['distance', 'name', 'altitude', 'condition', 'places'];
const SORT_ICONS: Record<SortBy, IconName> = { distance: 'locate', name: 'list', altitude: 'mountain', condition: 'shield', places: 'bed' };

function ResultsHeader() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const { results, sortBy, setSortBy, canReverse, isReversed, reverseSort, userLocation, byTown, setByTown } = useExplorer();
  const opposite = t(`explore.sort.${sortBy}${isReversed ? '' : 'Reversed'}`);
  const [open, setOpen] = useState(false);
  const options = SORTS.filter((sort) => sort !== 'distance' || userLocation);
  return (
    <View style={styles.header}>
      <Row gap={spacing.s8} style={styles.headerRow}>
        <Text weight="bold" numeric style={styles.flex} testID="results-count">{t('explore.count', { count: results.length, formatted: formatNumber(results.length, i18n.language) })}</Text>
        <TextAction testID="sort" label={t(`explore.sort.${sortBy}${isReversed ? 'Reversed' : ''}`)} icon="chevronDown" onPress={() => setOpen(!open)} />
        {canReverse ? <IconButton testID="sort-reverse" icon={isReversed ? 'arrowUp' : 'arrowDown'} iconSize={20} color={colors.accentText} style={styles.reverse} label={t('explore.sortReverse', { order: opposite })} onPress={reverseSort} /> : null}
      </Row>
      <SegmentedControl testID="group" value={byTown ? 'town' : 'all'} onChange={(value) => setByTown(value === 'town')} options={[{ value: 'all', label: t('explore.group.all') }, { value: 'town', label: t('explore.group.town') }]} />
      {open ? (
        <View style={styles.menu}>
          <Menu items={options.map((sort) => ({ icon: sort === sortBy ? 'check' : SORT_ICONS[sort], label: t(`explore.sort.${sort}`), testID: `sort-${sort}`, onPress: () => { setSortBy(sort); setOpen(false); } }))} />
        </View>
      ) : null}
    </View>
  );
}

/** El títol d'una zona, entre els refugis de la llista. */
interface AreaTitle { area: string; count: number }
/** El botó que obre o plega una zona amb molts refugis. */
interface AreaMore { more: string; count: number; isOpen: boolean }
type Line = Location | AreaTitle | AreaMore;
const isTitle = (line: Line): line is AreaTitle => 'area' in line;
const isMore = (line: Line): line is AreaMore => 'more' in line;
const keyOf = (line: Line) => (isTitle(line) ? `area-${line.area}` : isMore(line) ? `more-${line.more}` : line.id);
/** Refugis que s'ensenyen de cada zona abans de demanar-los tots. */
const PER_AREA = 5;
const NONE_OPEN: ReadonlySet<string> = new Set();

function AreaHeader({ area, count }: AreaTitle) {
  return (
    <Row gap={spacing.s8} accessible accessibilityRole="header" accessibilityLabel={`${area}, ${count}`} style={styles.area} testID={`area-${area}`}>
      <Text variant="card" numberOfLines={1} style={styles.flex}>{area}</Text>
      <Text variant="small" tone="soft" numeric>{count}</Text>
    </Row>
  );
}

const Gap = () => <View style={styles.gap} />;

/** Els mateixos refugis del mapa, en llista. */
export function RefugeResults() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { results, isLoading, userLocation, byTown, sortBy } = useExplorer();
  const refreshControl = usePullToReload(useReload(['refuges', 'list']));
  const { tabScrollEnd } = useScreenInsets();
  const open = useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const [openAreas, setOpenAreas] = useState(NONE_OPEN);
  const toggleArea = useCallback((area: string) => setOpenAreas((current) => {
    const next = new Set(current);
    if (!next.delete(area)) next.add(area);
    return next;
  }), []);
  const lines = useMemo<readonly Line[]>(() => (byTown
    ? groupByTown(results, sortBy === 'distance').flatMap<Line>(({ name, refuges }) => {
      const area = name ?? t('explore.group.unknown');
      const count = refuges.length;
      if (count <= PER_AREA) return [{ area, count }, ...refuges];
      const isOpen = openAreas.has(area);
      return [{ area, count }, ...(isOpen ? refuges : refuges.slice(0, PER_AREA)), { more: area, count, isOpen }];
    })
    : results), [byTown, results, sortBy, openAreas, t]);
  const renderItem = useCallback(({ item }: { item: Line }) => {
    if (isTitle(item)) return <AreaHeader {...item} />;
    if (isMore(item)) {
      const label = t(item.isOpen ? 'explore.group.less' : 'explore.group.more', { count: item.count, area: item.more });
      return <Row style={styles.more}><TextAction testID={`more-${item.more}`} label={label} icon={item.isOpen ? 'chevronUp' : 'chevronDown'} onPress={() => toggleArea(item.more)} /></Row>;
    }
    const km = userLocation ? Math.max(1, Math.round(distanceKm(userLocation, item.coord))) : null;
    const place = km === null ? placeOf(item) : [item.region || item.departement, t('explore.distance', { km })].filter(Boolean).join(', ');
    return <RefugeListItem refuge={item} place={place} onPress={open} withHeart />;
  }, [open, t, toggleArea, userLocation]);

  if (isLoading) {
    return (
      <View style={styles.flex}>
        <Column gap={spacing.s8} style={styles.loading}>
          <Row style={styles.headerRow}><Text tone="soft">{t('state.loadingRefuges')}</Text></Row>
          <SkeletonCards />
        </Column>
        <BottomFade />
      </View>
    );
  }
  if (results.length === 0) return <NoResults />;
  return (
    <View style={styles.flex}>
      <FlatList refreshControl={refreshControl} data={lines} keyExtractor={keyOf} renderItem={renderItem} ListHeaderComponent={ResultsHeader} ListHeaderComponentStyle={styles.above} ItemSeparatorComponent={Gap} contentContainerStyle={[styles.list, { paddingBottom: layout.tabBarSpace + 72 + tabScrollEnd }]} showsVerticalScrollIndicator={false} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7} testID="refuge-list" />
      <BottomFade />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { paddingTop: spacing.s10 },
  header: { marginBottom: spacing.s8 },
  headerRow: { minHeight: layout.touch },
  above: { zIndex: 2 },
  area: { paddingTop: spacing.s12, paddingHorizontal: spacing.s4 },
  more: { justifyContent: 'center' },
  reverse: { marginLeft: -spacing.s8, marginRight: -spacing.s12 },
  menu: { position: 'absolute', right: 0, top: layout.touch, zIndex: 2 },
  gap: { height: spacing.s8 },
  loading: { flex: 1, overflow: 'hidden', width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
});
