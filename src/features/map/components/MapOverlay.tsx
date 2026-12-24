import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Icon, Press, Spinner, Text, colors, layout, radius, shadows, spacing, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { MapLayer } from '../ExplorerContext';

/** Botó fosc que passa del mapa a la llista i al revés. */
export function ModeButton({ icon, label, onPress, busy, testID }: { icon: IconName; label: string; onPress: () => void; busy?: boolean; testID?: string }) {
  return (
    <Press testID={testID} accessibilityLabel={label} onPress={onPress} style={styles.mode}>
      {busy ? <Spinner color={colors.textOnBrand} size={20} /> : <Icon name={icon} size={20} color={colors.textOnBrand} />}
      <Text weight="semibold" tone="onBrand" numeric numberOfLines={1}>{label}</Text>
    </Press>
  );
}

export function MapControls({ onLocate, locating }: { onLocate: () => void; locating: boolean }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const buttons: { icon: IconName; label: string; onPress: () => void; busy?: boolean; testID: string }[] = [
    { icon: 'layers', label: t('explore.layersButton'), onPress: () => navigation.navigate('MapLayers'), testID: 'open-layers' },
    { icon: 'locate', label: t('explore.locate'), onPress: onLocate, busy: locating, testID: 'locate' },
    { icon: 'plus', label: t('explore.propose'), onPress: () => navigation.navigate('RefugeForm'), testID: 'propose-refuge' },
  ];
  return (
    <View style={styles.controls}>
      {buttons.map((button, index) => (
        <React.Fragment key={button.icon}>
          {index > 0 ? <View style={styles.separator} /> : null}
          <Press testID={button.testID} feedback="fade" accessibilityLabel={button.label} onPress={button.onPress} style={styles.control}>
            {button.busy ? <Spinner color={colors.accentText} size={22} /> : <Icon name={button.icon} size={22} />}
          </Press>
        </React.Fragment>
      ))}
    </View>
  );
}

const CREDITS: Record<MapLayer, { text: string; url: string }> = {
  osm: { text: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  topo: { text: '© OpenStreetMap, OpenTopoMap', url: 'https://opentopomap.org/about' },
};
/** Crèdit obligatori de les dades del mapa. */
export function Attribution({ layer }: { layer: MapLayer }) {
  const { text, url } = CREDITS[layer];
  return (
    <Text variant="caption" weight="medium" accessibilityRole="link" numberOfLines={2} maxFontSizeMultiplier={1.1} style={styles.credit} onPress={() => Linking.openURL(url).catch(() => undefined)}>{text}</Text>
  );
}

const styles = StyleSheet.create({
  mode: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.s8, paddingHorizontal: spacing.s20, borderRadius: radius.pill, backgroundColor: colors.brandDark, boxShadow: shadows.high },
  controls: { borderRadius: 26, backgroundColor: colors.material, boxShadow: shadows.high },
  control: { width: 52, height: 50, alignItems: 'center', justifyContent: 'center' },
  separator: { height: 1, marginHorizontal: spacing.s10, backgroundColor: colors.line },
  credit: { flexShrink: 1, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.attribution, minHeight: layout.touch / 2 },
});
