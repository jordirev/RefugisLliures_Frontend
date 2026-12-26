import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Column, FilterPill, Icon, Note, Press, Text, layout, radius, shadows, spacing, useScreenInsets, themed, useColors, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { useExplorer } from '../ExplorerContext';
import { activeFilters } from '../filters';
import { useOfflineMap } from '../offlineMap';
import { useServerState } from '../../shared/useServerState';
import { useFilterLabels } from '../useFilterLabels';

/** Prou perquè el mapa ja s'hagi pintat, i abans que ningú arribi al botó. */
const PRELOAD_MS = 400;

function SearchBar({ activeCount }: { activeCount: number }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const focused = useIsFocused();
  // Els filtres es deixen preparats: en tocar el botó només cal ensenyar-los
  useEffect(() => {
    if (!focused) return undefined;
    const timer = setTimeout(() => navigation.preload('Filters'), PRELOAD_MS);
    return () => clearTimeout(timer);
  }, [focused, navigation]);
  return (
    <View style={styles.bar}>
      <Press testID="open-search" feedback="fade" accessibilityRole="search" accessibilityLabel={t('explore.searchPlaceholder')} onPress={() => navigation.navigate('Search')} style={styles.search}>
        <Icon name="search" size={21} />
        <Text tone="soft" numberOfLines={1} style={styles.flex}>{t('explore.searchPlaceholder')}</Text>
      </Press>
      <Press testID="open-filters" accessibilityLabel={activeCount ? t('explore.filtersActive', { count: activeCount }) : t('explore.filters')} onPress={() => navigation.navigate('Filters')} style={styles.filters}>
        <Icon name="filter" size={21} color={colors.brandText} />
        {activeCount ? <View style={styles.badge}><Text variant="caption" weight="bold" tone="onBrand" style={styles.badgeText} maxFontSizeMultiplier={1}>{activeCount}</Text></View> : null}
      </Press>
    </View>
  );
}

/** Cerca i filtres actius, iguals al mapa i a la llista. */
export function ExplorerTop() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { top } = useScreenInsets();
  const { firebaseUser } = useAuth();
  const { filters, setFilters, isOffline, isError, retry } = useExplorer();
  const isDown = useServerState() === 'down';
  const hasMap = useOfflineMap().ready.length > 0;
  const label = useFilterLabels();
  const active = activeFilters(filters);
  return (
    <Column gap={spacing.s8} style={[styles.top, { paddingTop: top }]} pointerEvents="box-none">
      <View style={styles.inset}><SearchBar activeCount={active.length} /></View>
      {active.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pills} contentContainerStyle={styles.pillsRow}>
          {active.map((filter) => <FilterPill key={filter.id} label={label(filter, filters)} onRemove={() => setFilters(filter.without)} />)}
        </ScrollView>
      ) : null}
      {isOffline ? <View style={styles.inset}><Note kind="warning" icon="download" title={t('state.offlineTitle')} text={t(firebaseUser ? (hasMap ? 'state.offlineText' : 'state.offlineNoMap') : 'state.offlineNoSession')} /></View> : null}
      {isError ? <View style={styles.inset}><Note kind="warning" title={`${t('state.errorRefuges')}.`} text={isDown ? '' : t('state.errorOther')} action={{ label: t('ds.retry'), onPress: retry, testID: 'error-retry' }} /></View> : null}
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  top: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  inset: { paddingHorizontal: layout.gutter },
  bar: { height: 54, flexDirection: 'row', alignItems: 'center', paddingRight: 5, borderRadius: radius.pill, backgroundColor: colors.surface, boxShadow: shadows.high },
  search: { flex: 1, minWidth: 0, height: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingLeft: 18, paddingRight: spacing.s8, borderRadius: radius.pill },
  filters: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surfaceAccent },
  badge: { position: 'absolute', right: -2, top: -2, minWidth: 19, height: 19, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.accent },
  badgeText: { lineHeight: 15 },
  pills: { flexGrow: 0 },
  pillsRow: { gap: spacing.s8, paddingHorizontal: layout.gutter, paddingVertical: 2 },
}));
