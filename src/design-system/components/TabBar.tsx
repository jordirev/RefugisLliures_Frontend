import React from 'react';
import { StyleSheet, View } from 'react-native';
import { layout, radius, shadows, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Icon, Press, Text, type IconName } from '../primitives';
import { useScreenInsets } from './Screen';
import { SlidingPiece } from './SlidingPiece';

export interface TabItem { key: string; label: string; icon: IconName; dot?: boolean }
const GAP = 2;
/** Com es veu cada icona a la pestanya triada: plena del seu color. */
const FILLED: Partial<Record<IconName, IconName>> = { map: 'mapFilled', heart: 'heart', tools: 'tools', user: 'user' };

/** Barra de pestanyes flotant. La pantalla canvia a l'instant; la peça verda s'hi desplaça. */
export function TabBar({ items, active, onPress }: { items: readonly TabItem[]; active: string; onPress: (key: string) => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { tabBarBottom } = useScreenInsets();
  return (
    <View style={[styles.host, { bottom: tabBarBottom }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        <SlidingPiece index={items.findIndex((item) => item.key === active)} count={items.length} gap={GAP} inset={spacing.s4} style={styles.selected} />
        {items.map((item) => {
          const selected = item.key === active;
          const filled = selected ? FILLED[item.icon] : undefined;
          const color = selected ? colors.accentText : colors.textSoft;
          return (
            <Press key={item.key} testID={`tab-${item.key}`} feedback="none" accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected }} onPress={() => onPress(item.key)} style={styles.item}>
              <View>
                <Icon name={filled ?? item.icon} size={23} color={color} strokeWidth={selected ? 2 : 1.75} fill={filled ? color : 'none'} />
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

const sheet = themed((colors) => StyleSheet.create({
  host: { position: 'absolute', left: spacing.s16, right: spacing.s16, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 480, flexDirection: 'row', gap: GAP, padding: spacing.s4, borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.high },
  item: { flex: 1, minWidth: 0, minHeight: layout.tabBarHeight - 8, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.pill },
  selected: { borderRadius: radius.pill, backgroundColor: colors.surfaceAccent },
  dot: { position: 'absolute', top: -2, right: -5, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.dangerFill },
}));
