import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeInOut, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Press, Text, type IconName } from '../primitives';

const TRAVEL = 20;

/** Fila que s'encén i s'apaga. Tota la fila és el botó. */
export function SwitchRow({ title, subtitle, icon, on, onToggle, testID }: { title: string; subtitle?: string; icon?: IconName; on: boolean; onToggle: () => void; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  return (
    <Press testID={testID} feedback="fade" accessibilityRole="switch" accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} accessibilityState={{ checked: on }} onPress={onToggle} style={styles.row}>
      {icon ? <Icon name={icon} size={22} color={colors.accentText} /> : null}
      <Column flex={1} gap={1}>
        <Text weight="medium">{title}</Text>
        {subtitle ? <Text variant="small" tone="soft">{subtitle}</Text> : null}
      </Column>
      <View style={[styles.track, on ? styles.trackOn : null]}>
        <Animated.View style={[styles.thumb, reduced ? null : slide, { transform: [{ translateX: on ? TRAVEL : 0 }] }]} />
      </View>
    </Press>
  );
}

const slide = { transitionProperty: 'transform' as const, transitionDuration: duration.color, transitionTimingFunction: easeInOut };

const sheet = themed((colors) => StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingHorizontal: spacing.s16, paddingVertical: spacing.s12 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center', backgroundColor: colors.border },
  trackOn: { backgroundColor: colors.accent },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.thumb },
}));
