import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useIsFocused, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { TabParamList } from '../../../shell/navigation/types';
import { IconButton, Screen, layout, spacing, useColors, useScreenInsets, useSnackbar, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAvalanches } from '../../shared/avalanches';
import { ErrorState } from '../../shared/ErrorState';
import { ExplorerTop } from '../components/ExplorerTop';
import { Attribution, AvalancheLegend, EmergencyButton, MapControls, ModeButton } from '../components/MapOverlay';
import { RefugeMap } from '../components/RefugeMap';
import { RefugeResults } from '../components/RefugeResults';
import { SelectionCard } from '../components/SelectionCard';
import { useExplorer } from '../ExplorerContext';
import { activeFilters } from '../filters';
import { useOfflineMap } from '../offlineMap';

/** Mapa i llista: dues vistes dels mateixos refugis, amb la mateixa cerca i els mateixos filtres. */
export function ExplorerScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Map'>>();
  const { width } = useWindowDimensions();
  const { tabBarBottom } = useScreenInsets();
  const { show } = useSnackbar();
  const { results, filters, isLoading, isError, isOffline, retry, selected, select, focus, layer, representation, userLocation, locate, isLocated, hideLocation, showAvalanches } = useExplorer();
  const colors = useColors();
  const { zones } = useAvalanches();
  const painted = useMemo(() => (showAvalanches ? zones.map(({ level, geometry }) => ({ color: level ? colors.avalanche[level].ground : null, geometry })) : undefined), [showAvalanches, zones, colors]);
  const { status } = useOfflineMap();
  const focused = useIsFocused();
  const [locating, setLocating] = useState(false);
  const [userSeen, setUserSeen] = useState(false);
  const canHide = isLocated && userSeen;
  const [cardHeight, setCardHeight] = useState(208);

  // Un mapa sense cap punt no diu res: si els filtres ho treuen tot, s'ensenya quin convé treure
  const nothingFound = !isLoading && results.length === 0 && activeFilters(filters).length > 0;
  const isList = params?.mode === 'list' || nothingFound;
  const setMode = (mode: 'map' | 'list') => navigation.navigate('Tabs', { screen: 'Map', params: { mode } });
  const choosing = !!selected && !isList;
  // «Enrere» d'Android treu el refugi triat abans de sortir de l'app
  useFocusEffect(useCallback(() => {
    if (!choosing) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      select(null);
      return true;
    });
    return () => back.remove();
  }, [choosing, select]));
  const aboveTabs = tabBarBottom + layout.tabBarHeight + spacing.s20 + 2;
  const cardBottom = tabBarBottom + layout.tabBarHeight + 18;
  const wide = width >= 900;
  const controlsBottom = selected && !wide ? cardBottom + cardHeight + 12 : aboveTabs;

  /** Un toc centra; quan ja se'l veu, un altre toc apaga la ubicació. Si el mapa s'ha mogut lluny, torna a centrar. */
  const findMe = async () => {
    if (locating) return;
    if (canHide) {
      hideLocation();
      return;
    }
    setLocating(true);
    const found = await locate().catch(() => null);
    setLocating(false);
    if (!found) show(t('explore.locateDenied'), undefined, 'warning');
  };

  if (isError) return <Screen><ErrorState title={t('state.errorRefuges')} onRetry={retry} /></Screen>;
  return (
    <Screen testID="explorer-screen">
      {/* El mapa no es desmunta en passar a la llista: conserva el lloc i el zoom */}
      <View collapsable={false} style={styles.fill} accessibilityElementsHidden={isList} importantForAccessibility={isList ? 'no-hide-descendants' : 'auto'}>
        <RefugeMap refuges={results} selectedId={selected?.id ?? null} onSelect={select} focus={focus} layer={isOffline && status ? 'offline' : layer} representation={representation} userLocation={userLocation} zones={painted} onUserSeen={setUserSeen} />
        <View style={[styles.controls, { bottom: controlsBottom }]} pointerEvents="box-none"><EmergencyButton /><MapControls onLocate={findMe} locating={locating} located={isLocated} canHide={canHide} /></View>
        {selected ? (
          <>
            {!wide ? <View style={[styles.credit, { bottom: controlsBottom }]}><Attribution layer={layer} /></View> : null}
            <View style={[styles.card, { bottom: cardBottom }]} pointerEvents="box-none"><SelectionCard refuge={selected} onLayout={setCardHeight} /></View>
          </>
        ) : (
          <View style={[styles.bottomStack, { bottom: aboveTabs }]} pointerEvents="box-none">
            {painted?.length ? <AvalancheLegend /> : null}
            <Attribution layer={layer} />
            <ModeButton testID="show-list" icon="list" busy={isLoading} label={isLoading ? t('state.loadingRefuges') : t('explore.listButton', { count: results.length })} onPress={() => setMode('list')} />
          </View>
        )}
      </View>
      {isList && focused ? <View style={styles.list}><ExplorerTop /><RefugeResults /></View> : null}
      {!isList ? <View style={styles.top} pointerEvents="box-none"><ExplorerTop /></View> : null}
      {isList && results.length > 0 ? <View style={[styles.toMap, { bottom: cardBottom - 2 }]} pointerEvents="box-none"><ModeButton testID="show-map" icon="map" label={t('explore.mapButton')} onPress={() => setMode('map')} /></View> : null}
      {isList && results.length > 0 ? <View style={[styles.controls, { bottom: cardBottom - 2 }]}><IconButton testID="propose-refuge-list" icon="plus" look="solid" size={48} label={t('explore.propose')} onPress={() => navigation.navigate('RefugeForm')} /></View> : null}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  list: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  controls: { position: 'absolute', right: layout.gutter, gap: spacing.s10 },
  credit: { position: 'absolute', left: spacing.s10, right: 80, flexDirection: 'row' },
  card: { position: 'absolute', left: layout.gutter, right: layout.gutter, alignItems: 'center' },
  bottomStack: { position: 'absolute', left: layout.gutter, right: 84, alignItems: 'flex-start', gap: spacing.s8 },
  toMap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
}));
