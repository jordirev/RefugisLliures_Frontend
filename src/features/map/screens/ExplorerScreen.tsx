import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsFocused, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { TabParamList } from '../../../shell/navigation/types';
import { breakpoints, Row, Screen, colors, layout, spacing, useScreenInsets, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { ErrorState } from '../../shared/ErrorState';
import { ExplorerTop } from '../components/ExplorerTop';
import { Attribution, MapControls, ModeButton } from '../components/MapOverlay';
import { RefugeMap } from '../components/RefugeMap';
import { RefugeResults } from '../components/RefugeResults';
import { SelectionCard } from '../components/SelectionCard';
import { useExplorer } from '../ExplorerContext';
import { activeFilters } from '../filters';
import { useOfflineMap } from '../offlineMap';

/** Mapa i llista: dues vistes dels mateixos refugis, amb la mateixa cerca i els mateixos filtres. */
export function ExplorerScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Map'>>();
  const { width } = useWindowDimensions();
  const { tabBarBottom } = useScreenInsets();
  const { show } = useSnackbar();
  const { results, filters, isLoading, isError, isOffline, retry, selected, select, focus, layer, representation, userLocation, locate } = useExplorer();
  const { status } = useOfflineMap();
  const focused = useIsFocused();
  const [locating, setLocating] = useState(false);
  const [cardHeight, setCardHeight] = useState(208);

  // Un mapa sense cap punt no diu res: si els filtres ho treuen tot, s'ensenya quin convé treure
  const nothingFound = !isLoading && results.length === 0 && activeFilters(filters).length > 0;
  const isList = params?.mode === 'list' || nothingFound;
  const setMode = (mode: 'map' | 'list') => navigation.navigate('Tabs', { screen: 'Map', params: { mode } });
  const aboveTabs = tabBarBottom + layout.tabBarHeight + spacing.s20 + 2;
  const cardBottom = tabBarBottom + layout.tabBarHeight + 18;
  const wide = width >= 900;
  const controlsBottom = selected && !wide ? cardBottom + cardHeight + 12 : aboveTabs;

  const findMe = async () => {
    setLocating(true);
    const found = await locate().catch(() => null);
    setLocating(false);
    if (!found) show(t('explore.locateDenied'), undefined, 'warning');
  };

  if (isError) return <Screen><ErrorState title={t('state.errorRefuges')} onRetry={retry} /></Screen>;
  return (
    <Screen testID="explorer-screen">
      {/* El mapa no es desmunta en passar a la llista: conserva el lloc i el zoom */}
      <View style={styles.fill} accessibilityElementsHidden={isList} importantForAccessibility={isList ? 'no-hide-descendants' : 'auto'}>
        <RefugeMap refuges={results} selectedId={selected?.id ?? null} onSelect={select} focus={focus} layer={isOffline && status ? 'offline' : layer} representation={representation} userLocation={userLocation} />
        <View style={[styles.controls, { bottom: controlsBottom }]}><MapControls onLocate={findMe} locating={locating} /></View>
        {selected ? (
          <>
            {!wide ? <View style={[styles.credit, { bottom: controlsBottom }]}><Attribution layer={layer} /></View> : null}
            <View style={[styles.card, { bottom: cardBottom }]} pointerEvents="box-none"><SelectionCard refuge={selected} onLayout={setCardHeight} /></View>
          </>
        ) : (
          <Row gap={spacing.s8} align="flex-end" style={[styles.bottomRow, width < breakpoints.compact ? styles.bottomStack : null, { bottom: aboveTabs }]} pointerEvents="box-none">
            <ModeButton testID="show-list" icon="list" busy={isLoading} label={isLoading ? t('state.loadingRefuges') : t('explore.listButton', { count: results.length })} onPress={() => setMode('list')} />
            <Attribution layer={layer} />
          </Row>
        )}
      </View>
      {isList && focused ? <View style={styles.list}><ExplorerTop /><RefugeResults /></View> : null}
      {!isList ? <View style={styles.top} pointerEvents="box-none"><ExplorerTop /></View> : null}
      {isList && results.length > 0 ? <View style={[styles.toMap, { bottom: cardBottom - 2 }]} pointerEvents="box-none"><ModeButton testID="show-map" icon="map" label={t('explore.mapButton')} onPress={() => setMode('map')} /></View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  list: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  controls: { position: 'absolute', right: layout.gutter },
  credit: { position: 'absolute', left: spacing.s10, right: 80, flexDirection: 'row' },
  card: { position: 'absolute', left: layout.gutter, right: layout.gutter, alignItems: 'center' },
  bottomRow: { position: 'absolute', left: layout.gutter, right: 84 },
  bottomStack: { flexDirection: 'column-reverse', alignItems: 'flex-start' },
  toMap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
