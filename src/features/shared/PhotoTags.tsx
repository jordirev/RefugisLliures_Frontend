import React from 'react';
import { Linking, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Press, Text, radius, spacing, themed, useColors, useSnackbar, useThemed, type IconName } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';

const SOURCES: Record<string, string> = { 'www.pyrenees-refuges.com': 'Pyrénées Refuges' };

export function sourceName(url: string | null | undefined): string | null {
  const host = /^https:\/\/([^/?#]+)/.exec(url ?? '')?.[1] ?? '';
  return Object.hasOwn(SOURCES, host) ? SOURCES[host] : null;
}

function PhotoTag({ testID, icon, label, says, onPress, style }: { testID: string; icon: IconName; label: string; says: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} accessibilityRole="link" accessibilityLabel={says} hitSlop={spacing.s8} onPress={onPress} style={[styles.tag, style]}>
      <Text variant="caption" weight="semibold" tone="onBrand" numberOfLines={1} style={styles.name}>{label}</Text>
      <Icon name={icon} size={13} color={colors.textOnBrand} />
    </Press>
  );
}

export function SourceTag({ url, style }: { url: string | null | undefined; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const name = sourceName(url);
  if (!url || !name) return null;
  return <PhotoTag testID="photo-source" icon="external" label={name} says={t('photo.source', { name })} style={style} onPress={() => { Linking.openURL(url).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning')); }} />;
}

export function RenovationTag({ id, short = false, style }: { id: string | null | undefined; short?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  if (!id) return null;
  return <PhotoTag testID="photo-renovation" icon="tools" label={t(short ? 'photo.renovation' : 'photo.seeRenovation')} says={t('photo.seeRenovation')} style={style} onPress={() => navigation.navigate('Renovation', { id })} />;
}

const sheet = themed((colors) => StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.s4, paddingHorizontal: spacing.s8, paddingVertical: spacing.s4, borderRadius: radius.pill, backgroundColor: colors.scrim },
  name: { flexShrink: 1 },
}));
