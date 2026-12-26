import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { SwipedProvider } from '../primitives';
import { usePagePosition, usePageSwipe, usePaintedPages } from './usePages';

interface SwipePagesProps {
  index: number;
  onChange: (index: number) => void;
  children: React.ReactElement[];
  position?: SharedValue<number>;
  /** Què es veu d'una pàgina que encara no s'ha pintat. Si hi és, d'entrada només es pinta la que es veu. */
  placeholder?: React.ReactNode;
  testID?: string;
}

/** Pàgines de costat que es passen lliscant. */
export function SwipePages({ index, onChange, children, position: shared, placeholder, testID }: SwipePagesProps) {
  const [width, setWidth] = useState(useWindowDimensions().width);
  const last = children.length - 1;
  const own = usePagePosition(index);
  const position = shared ?? own;
  const swipe = usePageSwipe({ index, last, width, position, onChange });
  const painted = usePaintedPages(index, last);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: -position.value * width }] }));

  return (
    <SwipedProvider value>
    <GestureDetector gesture={swipe()}>
      <View collapsable={false} style={styles.window} testID={testID} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Animated.View style={[styles.row, { width: width * children.length }, moving]}>
          {children.map((page, at) => (
            <View key={page.key ?? at} style={{ width }} accessibilityElementsHidden={at !== index} importantForAccessibility={at === index ? 'auto' : 'no-hide-descendants'}>{placeholder === undefined || painted.has(at) ? page : placeholder}</View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
    </SwipedProvider>
  );
}

const styles = StyleSheet.create({ window: { flex: 1, overflow: 'hidden' }, row: { flex: 1, flexDirection: 'row' } });
