import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Column, FilterPill, Icon, IconButton, Press, Text, layout, radius, shadows, spacing, useScreenInsets, useSnackbar, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useExplorer } from '../ExplorerContext';
import { activeFilters } from '../filters';
import { useFilterLabels } from '../useFilterLabels';
import { serverStatus } from '../../../services/serverStatus';

/** Prou perquè el mapa ja s'hagi pintat, i abans que ningú arribi al botó. */
const PRELOAD_MS = 400;

/** Els refugis no han arribat: es tornen a demanar. Si és el servidor o la connexió, ja ho diu la franja de dalt. */
function RetryButton() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { isError, retry } = useExplorer();
  const [isRetrying, setRetrying] = useState(false);
  if (!isError && !isRetrying) return null;
  const again = async () => {
    setRetrying(true);
    const { isError: hasFailed } = await retry();
    setRetrying(false);
    if (hasFailed && !(await serverStatus.isUnreachable())) show(t('state.errorRefuges'), undefined, 'warning');
  };
  return <IconButton testID="error-retry" icon="refresh" color={colors.warning} busy={isRetrying} label={`${t('state.errorRefuges')}. ${t('ds.retry')}`} onPress={() => void again()} style={styles.retry} />;
}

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
      <RetryButton />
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
  const { filters, setFilters } = useExplorer();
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
  retry: { marginRight: spacing.s6, backgroundColor: colors.warningSoft },
  badge: { position: 'absolute', right: -2, top: -2, minWidth: 19, height: 19, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.accent },
  badgeText: { lineHeight: 15 },
  pills: { flexGrow: 0 },
  pillsRow: { gap: spacing.s8, paddingHorizontal: layout.gutter, paddingVertical: 2 },
}));
