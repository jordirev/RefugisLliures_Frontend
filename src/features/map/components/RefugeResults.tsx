import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { BottomFade, Body, Button, Column, EmptyState, IconButton, Menu, Row, SkeletonCards, Text, TextAction, layout, spacing, useColors, usePullToReload, useScreenInsets, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { formatNumber } from '../../../utils/numbers';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { distanceKm, kindImage, placeOf } from '../../shared/refugeView';
import { useReload } from '../../shared/useReload';
import { useExplorer, type SortBy } from '../ExplorerContext';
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
  const { results, sortBy, setSortBy, canReverse, isReversed, reverseSort, userLocation } = useExplorer();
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
      {open ? (
        <View style={styles.menu}>
          <Menu items={options.map((sort) => ({ icon: sort === sortBy ? 'check' : SORT_ICONS[sort], label: t(`explore.sort.${sort}`), testID: `sort-${sort}`, onPress: () => { setSortBy(sort); setOpen(false); } }))} />
        </View>
      ) : null}
    </View>
  );
}

const keyOf = (refuge: Location) => refuge.id;
const Gap = () => <View style={styles.gap} />;

/** Els mateixos refugis del mapa, en llista. */
export function RefugeResults() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { results, isLoading, userLocation } = useExplorer();
  const refreshControl = usePullToReload(useReload(['refuges', 'list']));
  const { tabScrollEnd } = useScreenInsets();
  const open = useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const renderItem = useCallback(({ item }: { item: Location }) => {
    const km = userLocation ? Math.max(1, Math.round(distanceKm(userLocation, item.coord))) : null;
    const place = km === null ? placeOf(item) : [item.departement || item.region, t('explore.distance', { km })].filter(Boolean).join(', ');
    return <RefugeListItem refuge={item} place={place} onPress={open} withHeart />;
  }, [open, t, userLocation]);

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
      <FlatList refreshControl={refreshControl} data={results} keyExtractor={keyOf} renderItem={renderItem} ListHeaderComponent={ResultsHeader} ListHeaderComponentStyle={styles.above} ItemSeparatorComponent={Gap} contentContainerStyle={[styles.list, { paddingBottom: layout.tabBarSpace + 72 + tabScrollEnd }]} showsVerticalScrollIndicator={false} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7} testID="refuge-list" />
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
  reverse: { marginLeft: -spacing.s8, marginRight: -spacing.s12 },
  menu: { position: 'absolute', right: 0, top: layout.touch, zIndex: 2 },
  gap: { height: spacing.s8 },
  loading: { flex: 1, overflow: 'hidden', width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
});
