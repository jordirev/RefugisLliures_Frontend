import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset, type SharedValue } from 'react-native-reanimated';
import { duration, easeOut, layout, spacing, SwipedProvider, usePageSwipe, usePaintedPages, usePullToReload, useScreenInsets, themed, useThemed, type Reload } from '../../../design-system';

interface RefugePagesProps {
  /** Secció que es veu. La 0 és «Informació». */
  index: number;
  onChange: (index: number) => void;
  /** La mateixa que tenen les pestanyes. */
  position: SharedValue<number>;
  hero: React.ReactNode;
  header: React.ReactNode;
  tabs: React.ReactNode;
  info: React.ReactNode;
  infoFooter: React.ReactNode;
  /** Les altres seccions. Ocupen tot el que queda sota les pestanyes. */
  children: React.ReactElement[];
  placeholder: React.ReactNode;
  reload: Reload;
}

/**
 * Les seccions d'un refugi, de costat. «Informació» porta la foto a sobre i les pestanyes al mig de la pantalla;
 * les altres entren per sota de les pestanyes, siguin on siguin, i la pantalla es plega fins a deixar-les a dalt.
 * «Informació» es queda muntada: en tornar-hi no es recarrega res.
 */
export function RefugePages({ index, onChange, position, hero, header, tabs, info, infoFooter, children, placeholder, reload }: RefugePagesProps) {
  const styles = useThemed(sheet);
  const { top } = useScreenInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const refreshControl = usePullToReload(reload, top);
  const scroll = useAnimatedRef<ScrollViewInstance>();
  const scrolled = useScrollOffset(scroll as never);
  const at = useRef(0);
  const [heroHeight, setHeroHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(top + spacing.s2 + layout.touch + spacing.s10);
  const [tabsHeight, setTabsHeight] = useState(49);
  const [folded, setFolded] = useState(false);
  const covered = index > 0;
  const foldAt = heroHeight ? heroHeight - headerHeight : Infinity;

  const fold = useCallback((animated: boolean) => {
    if (Number.isFinite(foldAt) && at.current < foldAt) scroll.current?.scrollTo({ y: foldAt, animated });
  }, [foldAt, scroll]);
  useEffect(() => { if (covered) fold(!reduced); }, [covered, fold, reduced]);

  const last = children.length;
  const swipe = usePageSwipe({ index, last, width, position, onChange });
  const painted = usePaintedPages(index, last);
  const away = useAnimatedStyle(() => ({ transform: [{ translateX: -position.value * width }] }));
  const unfolded = Number.isFinite(foldAt) ? foldAt : 0;
  const under = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - position.value) * width }, { translateY: Math.max(0, unfolded - scrolled.value) }] as const }));
  const hidden = (page: number) => ({ accessibilityElementsHidden: page !== index, importantForAccessibility: page === index ? 'auto' as const : 'no-hide-descendants' as const });

  return (
    <View collapsable={false} style={styles.window}>
      <Animated.ScrollView
        ref={scroll as never}
        testID="refuge-info"
        refreshControl={refreshControl}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        scrollEnabled={!covered}
        onScroll={({ nativeEvent }) => { at.current = nativeEvent.contentOffset.y; setFolded(at.current >= foldAt - 1); }}
        onContentSizeChange={() => { if (covered) fold(false); }}
        style={styles.flex}
      >
        <View testID="refuge-hero" {...hidden(0)} onLayout={({ nativeEvent }) => setHeroHeight(nativeEvent.layout.height)} style={{ marginBottom: -headerHeight }}>{hero}</View>
        <View>
          <Animated.View aria-hidden={!folded && !covered} pointerEvents={folded || covered ? 'auto' : 'none'} onLayout={({ nativeEvent }) => setHeaderHeight(nativeEvent.layout.height)} style={[styles.solid, styles.header, { opacity: folded || covered ? 1 : 0 }]}>{header}</Animated.View>
          <View style={styles.solid} onLayout={({ nativeEvent }) => setTabsHeight(nativeEvent.layout.height)}>{tabs}</View>
        </View>
        <GestureDetector gesture={swipe()}>
          <Animated.View collapsable={false} {...hidden(0)} style={away}><SwipedProvider value>{info}</SwipedProvider></Animated.View>
        </GestureDetector>
      </Animated.ScrollView>
      <Animated.View {...hidden(0)} style={away}>{infoFooter}</Animated.View>
      <GestureDetector gesture={swipe()}>
        <Animated.View collapsable={false} pointerEvents={covered ? 'auto' : 'none'} style={[styles.pages, { top: headerHeight + tabsHeight, width: width * last }, under]}>
          <SwipedProvider value>{children.map((page, place) => <View key={page.key} style={[styles.page, { width }]} {...hidden(place + 1)}>{painted.has(place + 1) ? page : placeholder}</View>)}</SwipedProvider>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  window: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  solid: { backgroundColor: colors.background },
  header: { transitionProperty: 'opacity', transitionDuration: duration.press, transitionTimingFunction: easeOut } as any,
  pages: { position: 'absolute', left: 0, bottom: 0, flexDirection: 'row' },
  page: { backgroundColor: colors.background },
}));
