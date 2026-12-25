import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { BusyIcon, Icon, DangerMark, Press, Text, radius, shadows, spacing, themed, useColors, useThemed, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { MapLayer } from '../ExplorerContext';

/** Botó fosc que passa del mapa a la llista i al revés. */
export function ModeButton({ icon, label, onPress, busy, testID }: { icon: IconName; label: string; onPress: () => void; busy?: boolean; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} accessibilityLabel={label} onPress={onPress} style={styles.mode}>
      <BusyIcon busy={busy} name={icon} size={20} color={colors.textOnBrand} />
      <Text weight="semibold" tone="onBrand" numeric numberOfLines={1}>{label}</Text>
    </Press>
  );
}

/** Drecera al 112 amb les coordenades d'on ets. No truca: obre la pantalla on es llegeixen. */
export function EmergencyButton() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  return (
    <Press testID="open-emergency" accessibilityLabel={t('explore.emergency')} onPress={() => navigation.navigate('Emergency')} style={styles.emergency}>
      <Icon name="phone" size={18} color={colors.textOnBrand} />
      <Text variant="caption" weight="semibold" tone="onBrand" numeric maxFontSizeMultiplier={1.2}>112</Text>
    </Press>
  );
}

export function MapControls({ onLocate, locating, located, canHide }: { onLocate: () => void; locating: boolean; located: boolean; canHide: boolean }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const buttons: { icon: IconName; label: string; onPress: () => void; busy?: boolean; on?: boolean; testID: string }[] = [
    { icon: 'layers', label: t('explore.layersButton'), onPress: () => navigation.navigate('MapLayers'), testID: 'open-layers' },
    { icon: 'locate', label: t(canHide ? 'explore.hideLocation' : 'explore.locate'), onPress: onLocate, busy: locating, on: located, testID: 'locate' },
    { icon: 'plus', label: t('explore.propose'), onPress: () => navigation.navigate('RefugeForm'), testID: 'propose-refuge' },
  ];
  return (
    <View style={styles.controls}>
      {buttons.map((button, index) => (
        <React.Fragment key={button.icon}>
          {index > 0 ? <View style={styles.separator} /> : null}
          <Press testID={button.testID} feedback="fade" accessibilityLabel={button.label} accessibilityState={button.on === undefined ? undefined : { selected: button.on }} onPress={button.onPress} style={[styles.control, button.on ? styles.controlOn : null]}>
            <BusyIcon busy={button.busy} name={button.icon} size={22} color={button.on ? colors.accentText : undefined} spinnerColor={colors.accentText} />
          </Press>
        </React.Fragment>
      ))}
    </View>
  );
}

/** Què vol dir cada color de les zones d'allaus. En tocar-la s'obren les capes, on es poden apagar. */
export function AvalancheLegend() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  return (
    <Press testID="avalanche-legend" accessibilityLabel={t('avalanche.legend')} onPress={() => navigation.navigate('MapLayers')} style={styles.legend}>
      <Text variant="small" weight="semibold">{t('avalanche.badge')}</Text>
      {([1, 2, 3, 4, 5] as const).map((level) => <DangerMark key={level} level={level} size={22} />)}
    </Press>
  );
}

const CREDITS: Record<MapLayer, { text: string; url: string }> = {
  osm: { text: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  topo: { text: '© OpenStreetMap, OpenTopoMap', url: 'https://opentopomap.org/about' },
};
/** Crèdit obligatori de les dades del mapa, sempre en una línia. */
export function Attribution({ layer }: { layer: MapLayer }) {
  const styles = useThemed(sheet);
  const { text, url } = CREDITS[layer];
  return (
    <Text variant="credit" weight="medium" accessibilityRole="link" numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.credit} onPress={() => Linking.openURL(url).catch(() => undefined)}>{text}</Text>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  mode: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.s8, paddingHorizontal: spacing.s20, borderRadius: radius.pill, backgroundColor: colors.brandDark, boxShadow: shadows.high },
  emergency: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 26, backgroundColor: colors.dangerFill, boxShadow: shadows.high },
  controls: { borderRadius: 26, backgroundColor: colors.material, boxShadow: shadows.high },
  control: { width: 52, height: 50, alignItems: 'center', justifyContent: 'center' },
  controlOn: { backgroundColor: colors.surfaceAccent },
  separator: { height: 1, marginHorizontal: spacing.s10, backgroundColor: colors.line },
  legend: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.s6, paddingHorizontal: spacing.s14, borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.high },
  credit: { flexShrink: 1, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.attribution },
}));
