import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, layout, radius, shadows, spacing } from '../tokens';
import { Icon, Press, Text, type IconName } from '../primitives';
import { useScreenInsets } from './Screen';

export interface TabItem { key: string; label: string; icon: IconName; dot?: boolean }
const FILLED: readonly IconName[] = ['heart', 'user'];

/** Barra de pestanyes flotant. Canvia a l'instant: es toca tot el dia. */
export function TabBar({ items, active, onPress }: { items: readonly TabItem[]; active: string; onPress: (key: string) => void }) {
  const { tabBarBottom } = useScreenInsets();
  return (
    <View style={[styles.host, { bottom: tabBarBottom }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        {items.map((item) => {
          const selected = item.key === active;
          const color = selected ? colors.accentText : colors.textSoft;
          return (
            <Press key={item.key} testID={`tab-${item.key}`} feedback="none" accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected }} onPress={() => onPress(item.key)} style={[styles.item, selected ? styles.selected : null]}>
              <View>
                <Icon name={item.icon} size={23} color={color} strokeWidth={selected ? 2 : 1.75} fill={selected && FILLED.includes(item.icon) ? color : 'none'} />
                {item.dot ? <View style={styles.dot} /> : null}
              </View>
              <Text variant="caption" weight={selected ? 'bold' : 'medium'} color={color} numberOfLines={1} maxFontSizeMultiplier={1.15}>{item.label}</Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.s16, right: spacing.s16, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 480, flexDirection: 'row', gap: 2, padding: spacing.s4, borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.high },
  item: { flex: 1, minWidth: 0, minHeight: layout.tabBarHeight - 8, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.pill },
  selected: { backgroundColor: colors.surfaceAccent },
  dot: { position: 'absolute', top: -2, right: -5, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.danger },
});
