import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const SETTLE = { duration: 340, dampingRatio: 1 } as const;

/** Pàgines de costat que es passen lliscant. Segueixen el dit, i en deixar-lo anar compta l'embranzida que porta. */
export function SwipePages({ index, onChange, children, testID }: { index: number; onChange: (index: number) => void; children: React.ReactElement[]; testID?: string }) {
  const [width, setWidth] = useState(useWindowDimensions().width);
  const last = children.length - 1;
  const target = useSharedValue(-index * width);
  const x = useSharedValue(-index * width);
  const from = useSharedValue(0);
  useEffect(() => {
    // Quan ve del dit, la pàgina ja hi va: tornar a començar li trauria l'embranzida
    if (target.value === -index * width) return;
    target.value = -index * width;
    x.value = withSpring(-index * width, SETTLE);
  }, [index, target, width, x]);

  const swipe = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onStart(() => {
      from.value = x.value;
    })
    .onUpdate((event) => {
      const next = from.value + event.translationX;
      const least = -last * width;
      // Passada l'última pàgina, cada cop costa més
      x.value = next > 0 ? next / 4 : next < least ? least + (next - least) / 4 : next;
    })
    .onEnd((event) => {
      const thrown = event.translationX + event.velocityX * 0.2;
      const step = thrown < -width * 0.35 ? 1 : thrown > width * 0.35 ? -1 : 0;
      const next = Math.min(last, Math.max(0, index + step));
      target.value = -next * width;
      x.value = withSpring(-next * width, { ...SETTLE, velocity: event.velocityX });
      if (next !== index) scheduleOnRN(onChange, next);
    });
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false} style={styles.window} testID={testID} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Animated.View style={[styles.row, { width: width * children.length }, moving]}>
          {children.map((page, position) => (
            <View key={page.key ?? position} style={{ width }} accessibilityElementsHidden={position !== index} importantForAccessibility={position === index ? 'auto' : 'no-hide-descendants'}>{page}</View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ window: { flex: 1, overflow: 'hidden' }, row: { flex: 1, flexDirection: 'row' } });
