import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import Animated, { FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { TabParamList } from '../../../shell/navigation/types';
import { IconButton, Screen, duration, easeOut, layout, spacing, useColors, useScreenInsets, useSnackbar, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAvalanches } from '../../shared/avalanches';
import { ExplorerTop } from '../components/ExplorerTop';
import { Attribution, EmergencyButton, MapControls, ModeButton } from '../components/MapOverlay';
import { RefugeMap } from '../components/RefugeMap';
import { RefugeResults } from '../components/RefugeResults';
import { RetryButton } from '../components/RetryButton';
import { SelectionCard } from '../components/SelectionCard';
import { useExplorer } from '../ExplorerContext';
import { activeFilters } from '../filters';
import { useOfflineMap } from '../offlineMap';

const leave = FadeOutDown.duration(duration.pill).reduceMotion(ReduceMotion.System);

export function ExplorerScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Map'>>();
  const { tabBarBottom, floating } = useScreenInsets();
  const { show } = useSnackbar();
  const { all, results, filters, isLoading, isError, isOffline, selected, select, focus, layer, representation, userLocation, locate, isLocated, hideLocation, showAvalanches } = useExplorer();
  const colors = useColors();
  const { zones } = useAvalanches();
  const painted = useMemo(() => (showAvalanches ? zones.map(({ level, geometry }) => ({ color: level ? colors.avalanche[level].ground : null, geometry })) : undefined), [showAvalanches, zones, colors]);
  const { zones: savedZones } = useOfflineMap();
  const hasSavedMap = Object.keys(savedZones).length > 0;
  const [locating, setLocating] = useState(false);
  const [userSeen, setUserSeen] = useState(false);
  const canHide = isLocated && userSeen;

  const canList = isLoading || all.length > 0;
  const nothingFound = !isLoading && results.length === 0 && activeFilters(filters).length > 0;
  const isList = canList && (params?.mode === 'list' || nothingFound);
  const setMode = (mode: 'map' | 'list') => navigation.navigate('Tabs', { screen: 'Map', params: { mode } });
  const choosing = !!selected && !isList;
  useFocusEffect(useCallback(() => {
    if (!choosing) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      select(null);
      return true;
    });
    return () => back.remove();
  }, [choosing, select]));
  const aboveTabs = tabBarBottom + layout.tabBarHeight + floating + spacing.s20 + 2;
  const cardBottom = tabBarBottom + layout.tabBarHeight + floating + 18;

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

  return (
    <Screen testID="explorer-screen">
      <View collapsable={false} style={styles.fill} accessibilityElementsHidden={isList} importantForAccessibility={isList ? 'no-hide-descendants' : 'auto'}>
        <RefugeMap refuges={results} selectedId={selected?.id ?? null} onSelect={select} focus={focus} layer={isOffline && hasSavedMap ? 'offline' : layer} representation={representation} userLocation={userLocation} zones={painted} onUserSeen={setUserSeen} />
        <Animated.View testID="map-tools" style={[styles.tools, selected ? styles.hidden : null]} pointerEvents={selected ? 'none' : 'box-none'} accessibilityElementsHidden={!!selected} importantForAccessibility={selected ? 'no-hide-descendants' : 'auto'}>
          <View style={[styles.controls, { bottom: aboveTabs }]} pointerEvents="box-none"><EmergencyButton /><MapControls onLocate={findMe} locating={locating} located={isLocated} canHide={canHide} /></View>
          <View style={[styles.bottomStack, { bottom: aboveTabs }]} pointerEvents="box-none">
            <Attribution layer={layer} />
            <View style={styles.actions} pointerEvents="box-none">
              {canList ? <ModeButton testID="show-list" icon="list" busy={isLoading} label={isLoading ? t('state.loadingRefuges') : t('explore.listButton', { count: results.length })} onPress={() => setMode('list')} /> : null}
              <RetryButton />
            </View>
          </View>
        </Animated.View>
        {selected ? <Animated.View exiting={leave} style={[styles.card, { bottom: cardBottom }]} pointerEvents="box-none"><SelectionCard refuge={selected} /></Animated.View> : null}
      </View>
      {isList ? <View style={styles.list}><ExplorerTop /><RefugeResults /></View> : null}
      {!isList ? <View style={styles.top} pointerEvents="box-none"><ExplorerTop /></View> : null}
      {isList ? (
        <View style={[styles.toMap, isError ? styles.besideAdd : null, styles.actions, { bottom: cardBottom - 2 }]} pointerEvents="box-none">
          {results.length > 0 ? <ModeButton testID="show-map" icon="map" label={t('explore.mapButton')} onPress={() => setMode('map')} /> : null}
          <RetryButton />
        </View>
      ) : null}
      {isList && results.length > 0 ? <View style={[styles.controls, { bottom: cardBottom - 2 }]}><IconButton testID="propose-refuge-list" icon="plus" look="solid" size={48} label={t('explore.propose')} onPress={() => navigation.navigate('RefugeForm')} /></View> : null}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  list: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  controls: { position: 'absolute', right: layout.gutter, gap: spacing.s10 },
  tools: { ...StyleSheet.absoluteFill, transitionProperty: 'opacity', transitionDuration: duration.color, transitionTimingFunction: easeOut } as any,
  hidden: { opacity: 0 },
  card: { position: 'absolute', left: layout.gutter, right: layout.gutter, alignItems: 'center' },
  bottomStack: { position: 'absolute', left: layout.gutter, right: 84, alignItems: 'flex-start', gap: spacing.s8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.s8 },
  toMap: { position: 'absolute', left: 0, right: 0, justifyContent: 'center' },
  besideAdd: { left: layout.gutter, right: layout.gutter + 48 + spacing.s8 },
}));
