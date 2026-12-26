import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View, type FlatListInstance, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { BottomFade, Body, Button, Column, EmptyState, IconButton, LetterScroller, Menu, Row, SkeletonCards, SwipeTabs, Text, TextAction, layout, spacing, useColors, useScreenInsets, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { formatNumber } from '../../../utils/numbers';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { distanceKm, kindImage, placeOf } from '../../shared/refugeView';
import { useExplorer, type SortBy } from '../ExplorerContext';
import { groupByTown } from '../areas';
import { activeFilters, NO_FILTERS, suggestRemoval } from '../filters';
import { letterOfLine, letterStarts } from '../letters';
import { RowHeights } from '../rowHeights';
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
    <>
    <Row gap={spacing.s8} style={styles.header}>
      <Text weight="bold" numeric style={styles.flex} testID="results-count">{t('explore.count', { count: results.length, formatted: formatNumber(results.length, i18n.language) })}</Text>
      <TextAction testID="sort" label={t(`explore.sort.${sortBy}${isReversed ? 'Reversed' : ''}`)} icon="chevronDown" onPress={() => setOpen(!open)} />
      {canReverse ? <IconButton testID="sort-reverse" icon={isReversed ? 'arrowDown' : 'arrowUp'} iconSize={20} color={colors.accentText} style={styles.reverse} label={t('explore.sortReverse', { order: opposite })} onPress={reverseSort} /> : null}
    </Row>
      {/* Fora de la fila: Android retalla el que diu al lector de pantalla a la mida del pare, i les opcions quedaven totes al mateix lloc */}
      {open ? (
        <View style={styles.menu}>
          <Menu items={options.map((sort) => ({ icon: sort === sortBy ? 'check' : SORT_ICONS[sort], label: t(`explore.sort.${sort}`), testID: `sort-${sort}`, onPress: () => { setSortBy(sort); setOpen(false); } }))} />
        </View>
      ) : null}
    </>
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
/** Un nom llarg ocupa dues línies: les targetes d'una mateixa mena fan gairebé la mateixa alçada. */
const likeOf = (line: Line) => (isTitle(line) ? 'area' : isMore(line) ? 'more' : `${line.name.length > 21}-${line.condition}`);
/** Refugis que s'ensenyen de cada zona abans de demanar-los tots. */
const PER_AREA = 5;
/** Amb menys lletres no cal cap barra: la llista és curta. */
const MIN_LETTERS = 4;
const NONE_OPEN: ReadonlySet<string> = new Set();

function AreaHeader({ area, count }: AreaTitle) {
  return (
    <Row gap={spacing.s8} accessible accessibilityRole="header" accessibilityLabel={`${area}, ${count}`} style={styles.area} testID={`area-${area}`}>
      <Text variant="card" numberOfLines={1} style={styles.flex}>{area}</Text>
      <Text variant="small" tone="soft" numeric>{count}</Text>
    </Row>
  );
}

/** Si una targeta de més amunt fa una altra alçada que l'estimada, el que es llegeix no es mou. */
const KEEP_PLACE = { minIndexForVisible: 0 };
/** El que pot trigar la llista a pintar les targetes d'on s'ha deixat la barra. */
const SETTLE_MS = 1000;
function Gap() {
  const { background } = useColors();
  return <View style={[styles.gap, { backgroundColor: background }]} />;
}

/** Tots els refugis seguits, o classificats per zones. */
function ResultList({ byTown }: { byTown: boolean }) {
  const { t } = useTranslation();
  const { background } = useColors();
  const navigation = useAppNavigation();
  const { results, userLocation, sortBy } = useExplorer();
  const { systemBar, tabScrollEnd } = useScreenInsets();
  const open = useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const list = useRef<FlatListInstance>(null);
  const order = useRef({ results, key: 0 });
  if (order.current.results !== results) order.current = { results, key: order.current.key + 1 };
  const orderKey = order.current.key;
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
  const rows = useMemo(() => lines.map((line) => ({ key: keyOf(line), like: likeOf(line) })), [lines]);
  const [heights] = useState(() => new RowHeights(rows, spacing.s8));
  heights.setRows(rows);
  const layoutOf = useCallback((_lines: unknown, index: number) => heights.at(index), [heights]);
  const renderLine = useCallback((item: Line) => {
    if (isTitle(item)) return <AreaHeader {...item} />;
    if (isMore(item)) {
      const label = t(item.isOpen ? 'explore.group.less' : 'explore.group.more', { count: item.count, area: item.more });
      return <Row style={styles.more}><TextAction testID={`more-${item.more}`} label={label} icon={item.isOpen ? 'chevronUp' : 'chevronDown'} onPress={() => toggleArea(item.more)} /></Row>;
    }
    const km = userLocation ? Math.max(1, Math.round(distanceKm(userLocation, item.coord))) : null;
    const place = km === null ? placeOf(item) : [item.region || item.departement, t('explore.distance', { km })].filter(Boolean).join(', ');
    return <RefugeListItem refuge={item} place={place} onPress={open} withHeart />;
  }, [open, t, toggleArea, userLocation]);
  const renderItem = useCallback(({ item }: { item: Line }) => <View style={{ backgroundColor: background }} onLayout={({ nativeEvent }) => heights.measure(keyOf(item), nativeEvent.layout.height)}>{renderLine(item)}</View>, [background, heights, renderLine]);

  // Per ordre alfabètic, una barra al costat per anar de pressa a una lletra. Per zones, és la lletra de la zona
  const alphabetical = byTown ? sortBy !== 'distance' : sortBy === 'name';
  const starts = useMemo(() => {
    const found = alphabetical ? letterStarts(lines.map((line) => (isTitle(line) ? line.area : byTown || isMore(line) ? null : line.name))) : [];
    return found.length >= MIN_LETTERS ? found : [];
  }, [alphabetical, byTown, lines]);
  const hasLetters = starts.length > 0;
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = 0; }, [orderKey, progress]);
  const dragging = useRef(false);
  /** Fins on es pot desplaçar la llista. */
  const size = useRef({ content: 0, window: 0 });
  const [grabs, setGrabs] = useState(0);
  const [isHeld, setIsHeld] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);
  const reach = () => Math.max(1, size.current.content - size.current.window);
  const track = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!dragging.current) progress.value = Math.min(1, Math.max(0, event.nativeEvent.contentOffset.y / reach()));
  };
  // En agafar la barra es torna a estimar l'alçada de les files que encara no s'han vist
  const grab = () => {
    dragging.current = true;
    heights.estimate();
    setGrabs((count) => count + 1);
    clearTimeout(settle.current);
    setIsHeld(true);
  };
  // El dit envia més posicions que fotogrames hi ha: només es va a l'última, que si no la llista fa tard
  const target = useRef(0);
  const frame = useRef<number | null>(null);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  const drag = (fraction: number) => {
    target.current = fraction;
    frame.current ??= requestAnimationFrame(() => {
      frame.current = null;
      list.current?.scrollToOffset({ offset: target.current * reach(), animated: false });
    });
  };
  const release = () => {
    dragging.current = false;
    settle.current = setTimeout(() => setIsHeld(false), SETTLE_MS);
  };
  const letterAt = (fraction: number) => letterOfLine(starts, heights.rowAt(fraction));
  const end = layout.tabBarSpace + 72 + tabScrollEnd;
  return (
    <View style={styles.flex}>
      {/* Amb la barra es va més de pressa que no es pinten les targetes: a sota hi ha l'esquelet, i no un buit. Les files tenen fons perquè no s'hi vegi a través */}
      {isHeld ? <View testID="list-skeleton" pointerEvents="none" style={[styles.beneath, styles.list, styles.besideLetters]}><SkeletonCards /></View> : null}
      {/* Un altre ordre és una altra llista: es comença a llegir pel principi */}
      <FlatList key={orderKey} ref={list} data={lines} extraData={grabs} getItemLayout={layoutOf} maintainVisibleContentPosition={KEEP_PLACE} keyExtractor={keyOf} renderItem={renderItem} ItemSeparatorComponent={Gap} onScroll={hasLetters ? track : undefined} scrollEventThrottle={16} onLayout={({ nativeEvent }) => { size.current.window = nativeEvent.layout.height; }} onContentSizeChange={(_width, height) => { size.current.content = height; }} overScrollMode="always" style={{ marginBottom: systemBar }} contentContainerStyle={[styles.list, hasLetters ? styles.besideLetters : null, { paddingBottom: end }]} showsVerticalScrollIndicator={false} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7} testID="refuge-list" />
      {hasLetters ? <View pointerEvents="box-none" style={[styles.letters, { bottom: end + systemBar }]}><LetterScroller key={orderKey} testID="letters" progress={progress} letterAt={letterAt} onGrab={grab} onDrag={drag} onRelease={release} /></View> : null}
    </View>
  );
}

const GROUPS = ['all', 'town'] as const;

/** Els mateixos refugis del mapa, en llista. */
export function RefugeResults() {
  const { t } = useTranslation();
  const { results, isLoading, byTown, setByTown } = useExplorer();
  const skeleton = <View style={styles.loading}><SkeletonCards /></View>;
  if (isLoading) {
    return (
      <View style={styles.flex}>
        <Row style={styles.header}><Text tone="soft">{t('state.loadingRefuges')}</Text></Row>
        {skeleton}
        <BottomFade />
      </View>
    );
  }
  if (results.length === 0) return <NoResults />;
  return (
    <View style={styles.flex}>
      <ResultsHeader />
      <SwipeTabs testID="group" value={byTown ? 'town' : 'all'} onChange={(group) => setByTown(group === 'town')} options={GROUPS.map((value) => ({ value, label: t(`explore.group.${value}`) }))} placeholder={skeleton}>
        {GROUPS.map((group) => <ResultList key={group} byTown={group === 'town'} />)}
      </SwipeTabs>
      <BottomFade />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { paddingTop: spacing.s10 },
  header: { minHeight: layout.touch, zIndex: 2, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  area: { paddingTop: spacing.s12, paddingHorizontal: spacing.s4 },
  more: { justifyContent: 'center' },
  reverse: { marginLeft: -spacing.s8, marginRight: -spacing.s12 },
  menu: { position: 'absolute', right: layout.gutter, top: layout.touch, zIndex: 2 },
  gap: { height: spacing.s8 },
  loading: { flex: 1, overflow: 'hidden', width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  letters: { position: 'absolute', top: 0, right: 0, width: 160 },
  beneath: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  besideLetters: { paddingRight: 30 },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
});
