import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeOut, layout, spacing, usePullToReload, useScreenInsets, themed, useThemed, type Reload } from '../../../design-system';

interface InfoLayerProps {
  /** Hi ha una altra secció a sobre. */
  covered: boolean;
  hero: React.ReactNode;
  header: React.ReactNode;
  tabs: React.ReactNode;
  children: React.ReactNode;
  footer: React.ReactNode;
  reload: Reload;
}

/**
 * La secció «Informació». Es queda muntada a sota de les altres: en tornar-hi no es recarrega res.
 * Mentre és a sota es plega fins a deixar la capçalera i les pestanyes on les té la secció de sobre,
 * i així en canviar només canvia el contingut.
 */
export function InfoLayer({ covered, hero, header, tabs, children, footer, reload }: InfoLayerProps) {
  const styles = useThemed(sheet);
  const { top } = useScreenInsets();
  const reduced = useReducedMotion();
  const refreshControl = usePullToReload(reload, top);
  const scroll = useRef<ScrollViewInstance>(null);
  const at = useRef(0);
  const [heroHeight, setHeroHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(top + spacing.s2 + layout.touch + spacing.s10);
  const [folded, setFolded] = useState(false);
  const foldAt = heroHeight ? heroHeight - headerHeight : Infinity;

  const fold = useCallback((animated: boolean) => {
    if (Number.isFinite(foldAt) && at.current < foldAt) scroll.current?.scrollTo({ y: foldAt, animated });
  }, [foldAt]);
  useEffect(() => { if (covered) fold(!reduced); }, [covered, fold, reduced]);

  return (
    <View collapsable={false} style={styles.flex} aria-hidden={covered}>
      <ScrollView
        ref={scroll}
        testID="refuge-info"
        refreshControl={refreshControl}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => { at.current = nativeEvent.contentOffset.y; setFolded(at.current >= foldAt - 1); }}
        onContentSizeChange={() => { if (covered) fold(false); }}
        style={styles.flex}
      >
        <View testID="refuge-hero" onLayout={({ nativeEvent }) => setHeroHeight(nativeEvent.layout.height)} style={{ marginBottom: -headerHeight }}>{hero}</View>
        <View>
          <Animated.View aria-hidden={!folded} pointerEvents={folded ? 'auto' : 'none'} onLayout={({ nativeEvent }) => setHeaderHeight(nativeEvent.layout.height)} style={[styles.solid, styles.header, { opacity: folded ? 1 : 0 }]}>{header}</Animated.View>
          <View style={styles.solid}>{tabs}</View>
        </View>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  solid: { backgroundColor: colors.background },
  header: { transitionProperty: 'opacity', transitionDuration: duration.press, transitionTimingFunction: easeOut } as any,
}));
