import React from 'react';
import { Linking, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Press, Text, radius, spacing, themed, useColors, useSnackbar, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

/** Webs d'on s'importen fotos. L'app només obre enllaços d'aquestes. */
const SOURCES: Record<string, string> = { 'www.pyrenees-refuges.com': 'Pyrénées Refuges' };

export function sourceName(url: string | null | undefined): string | null {
  const host = /^https:\/\/([^/?#]+)/.exec(url ?? '')?.[1] ?? '';
  return Object.hasOwn(SOURCES, host) ? SOURCES[host] : null;
}

/** D'on ve una foto importada. Tocar-la obre la pàgina del refugi en aquella web. */
export function SourceTag({ url, style }: { url: string | null | undefined; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const name = sourceName(url);
  if (!url || !name) return null;
  return (
    <Press testID="photo-source" accessibilityRole="link" accessibilityLabel={t('photo.source', { name })} hitSlop={spacing.s8} onPress={() => { Linking.openURL(url).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning')); }} style={[styles.tag, style]}>
      <Text variant="caption" weight="semibold" tone="onBrand" numberOfLines={1} style={styles.name}>{name}</Text>
      <Icon name="external" size={13} color={colors.textOnBrand} />
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.s4, paddingHorizontal: spacing.s8, paddingVertical: spacing.s4, borderRadius: radius.pill, backgroundColor: colors.scrim },
  name: { flexShrink: 1 },
}));
