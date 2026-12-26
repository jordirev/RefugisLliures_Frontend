import React, { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Column, Field, IconButton, KindMarker, Row, Text, duration, easeOut, layout, radius, shadows, spacing, useGoBack, useScreenInsets, useSnackbar, themed, useThemed, type IconName, type RefugeKind } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useExplorer } from '../../map';
import { RefugeMap } from '../../map/components/RefugeMap';
import { Attribution } from '../../map/components/MapOverlay';
import { DEFAULT_VIEW } from '../../map/mapDocument';
import { useOfflineMap } from '../../map/offlineMap';
import type { MapFocus } from '../../map/ExplorerContext';
import { distanceKm } from '../../shared/refugeView';
import { parseCoordinates, type RefugeDraft } from '../refugeDraft';

/** En una pantalla baixa, a dalt no hi caben el crèdit i l'ajuda alhora. */
const SHORT = 640;
const DECIMALS = 5;
/** El mapa arrodoneix a píxels: per sota d'això, el punt és el que s'ha escrit. */
const SAME_POINT_KM = 0.005;

export type Point = Pick<RefugeDraft, 'latitude' | 'longitude'>;
/** Les coordenades com les escriu el mapa. */
export const pointAt = (lat: number, lng: number): Point => ({ latitude: lat.toFixed(DECIMALS), longitude: lng.toFixed(DECIMALS) });

/**
 * El punt que hi ha sota la marca. El trien el mapa, els dos camps o la ubicació del telèfon.
 * `startTouched`: el punt d'inici ja l'ha triat algú.
 */
export function usePointPicker(value: Point, onChange: (point: Partial<Point>) => void, startTouched: boolean) {
  const { userLocation } = useExplorer();
  const coordinates = parseCoordinates(value);
  const [touched, setTouched] = useState(startTouched);
  const [showError, setShowError] = useState(false);
  // On el mapa ha d'arribar sol: les coordenades d'inici o les escrites
  const expected = useRef(coordinates);
  const [focus, setFocus] = useState<MapFocus>(() =>
    coordinates ? { id: 1, lat: coordinates.lat, lng: coordinates.long, zoom: 15 } : userLocation ? { id: 1, lat: userLocation.latitude, lng: userLocation.longitude, zoom: 14 } : { id: 1, ...DEFAULT_VIEW });

  const moved = (lat: number, lng: number) => {
    // El mapa ha arribat on deien les coordenades: no s'han de tornar a omplir
    if (expected.current && distanceKm({ latitude: lat, longitude: lng }, expected.current) < SAME_POINT_KM) return;
    expected.current = null;
    const next = pointAt(lat, lng);
    // El primer avís del mapa és on s'ha obert, no un lloc triat
    if (value.latitude && (next.latitude !== value.latitude || next.longitude !== value.longitude)) setTouched(true);
    setShowError(false);
    onChange(next);
  };
  const goTyped = () => {
    if (!coordinates) return;
    if (expected.current?.lat === coordinates.lat && expected.current.long === coordinates.long) return;
    expected.current = coordinates;
    setTouched(true);
    setFocus((current) => ({ id: current.id + 1, lat: coordinates.lat, lng: coordinates.long, zoom: Math.max(15, current.zoom) }));
  };
  const goTo = (lat: number, lng: number) => setFocus((current) => ({ id: current.id + 1, lat, lng, zoom: 15 }));
  /** Fals, i ho diu a sota dels camps, si el punt no és bo. */
  const check = () => {
    setShowError(!coordinates);
    return !!coordinates;
  };
  return { value, onChange, coordinates, touched, showError, focus, moved, goTyped, goTo, check };
}

interface PointPickerProps {
  picker: ReturnType<typeof usePointPicker>;
  kind: RefugeKind;
  title: string;
  subtitle: string;
  closeIcon: IconName;
  closeLabel: string;
  /** A sota del títol: els passos del formulari. */
  progress?: React.ReactNode;
  /** A sobre dels camps: el refugi que ja hi ha a prop. */
  notice?: React.ReactNode;
  /** Els botons de baix. */
  children: React.ReactNode;
}

/** Es mou el mapa i la marca queda quieta al mig. */
export function PointPicker({ picker, kind, title, subtitle, closeIcon, closeLabel, progress, notice, children }: PointPickerProps) {
  const { value, onChange, touched, showError, focus, moved, goTyped, goTo } = picker;
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { height } = useWindowDimensions();
  const { top, bottom } = useScreenInsets();
  const { show } = useSnackbar();
  const { all, isOffline, userLocation, locate } = useExplorer();
  const hasSavedMap = Object.keys(useOfflineMap().zones).length > 0;
  // Per situar un refugi cal veure el relleu
  const layer = isOffline && hasSavedMap ? 'offline' : 'topo';
  const [panel, setPanel] = useState(240);
  const [header, setHeader] = useState(120);
  const [locating, setLocating] = useState(false);

  const findMe = async () => {
    setLocating(true);
    const found = await locate().catch(() => null);
    setLocating(false);
    if (!found) show(t('explore.locateDenied'), undefined, 'warning');
    else goTo(found.latitude, found.longitude);
  };
  // Si el tauler puja, el mapa puja amb ell perquè la marca no quedi mai amagada
  const lift = Math.max(0, Math.min(height / 2 - header - top - 80, height / 2 - (height - panel - 44)));
  const typing = { keyboardType: 'numbers-and-punctuation' as const, autoCorrect: false, onBlur: goTyped, onSubmitEditing: goTyped };

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.motion, { transform: [{ translateY: -lift }] }]}>
        <RefugeMap refuges={all} focus={focus} layer={layer} userLocation={userLocation} onMove={moved} />
        <View style={styles.pin} pointerEvents="none">
          <KindMarker variant="picker" kind={kind} />
          <View style={styles.stem} />
          <View style={styles.shadow} />
          {!touched ? <View style={styles.hintBox}><Text variant="small" weight="semibold" tone="onBrand" style={styles.hint}>{t('newRefuge.moveMap')}</Text></View> : null}
        </View>
      </Animated.View>
      <View style={[styles.header, { top: top - 8 }]} onLayout={(event) => setHeader(event.nativeEvent.layout.height)}>
        <Row gap={spacing.s4} style={styles.headerRow}>
          <IconButton testID="header-back" icon={closeIcon} label={closeLabel} onPress={goBack} />
          <Column flex={1}>
            <Text variant="card" accessibilityRole="header" align="center">{title}</Text>
            <Text variant="caption" tone="soft" align="center" numberOfLines={1}>{subtitle}</Text>
          </Column>
          <View style={styles.headerSide} />
        </Row>
        {progress}
      </View>
      <View style={[styles.credit, height < SHORT ? { bottom: panel + spacing.s12 } : { top: top + header + 20 }]}><Attribution layer="topo" /></View>
      <View style={[styles.locate, { bottom: panel + spacing.s12 }]}><IconButton testID="pick-locate" icon="locate" size={50} busy={locating} label={t('explore.locate')} onPress={findMe} style={styles.locateButton} /></View>
      <View style={[styles.panel, { paddingBottom: bottom }]} onLayout={(event) => setPanel(event.nativeEvent.layout.height)}>
        <Column gap={spacing.s16} style={styles.panelContent}>
          {notice}
          <Row gap={spacing.s10} align="flex-start">
            <View style={styles.flex}><Field testID="latitude" label={t('newRefuge.latitude')} value={value.latitude} onChangeText={(latitude) => onChange({ latitude: latitude.replace(',', '.') })} {...typing} /></View>
            <View style={styles.flex}><Field testID="longitude" label={t('newRefuge.longitude')} value={value.longitude} onChangeText={(longitude) => onChange({ longitude: longitude.replace(',', '.') })} {...typing} /></View>
          </Row>
          {showError ? <Text variant="small" tone="danger" accessibilityRole="alert">{t('newRefuge.coordError')}</Text> : null}
          {children}
        </Column>
      </View>
    </>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  motion: { transitionProperty: 'transform', transitionDuration: duration.fold, transitionTimingFunction: easeOut } as any,
  // La punta de la marca cau just al centre del mapa
  pin: { position: 'absolute', left: 0, right: 0, bottom: '50%', alignItems: 'center' },
  stem: { width: 4, height: 16, marginTop: -2, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.accent },
  shadow: { width: 16, height: 6, marginTop: -2, borderRadius: 8, backgroundColor: colors.scrim, opacity: 0.5 },
  hintBox: { position: 'absolute', bottom: 94, left: 0, right: 0, alignItems: 'center' },
  hint: { paddingVertical: 9, paddingHorizontal: spacing.s16, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.brandDark },
  header: { position: 'absolute', left: spacing.s12, right: spacing.s12, paddingTop: 6, paddingHorizontal: spacing.s4, paddingBottom: spacing.s8, borderRadius: radius.sheet, backgroundColor: colors.material, boxShadow: shadows.high },
  headerRow: { paddingHorizontal: spacing.s4 },
  headerSide: { width: layout.touch },
  credit: { position: 'absolute', left: spacing.s12, right: 90, flexDirection: 'row' },
  locate: { position: 'absolute', right: layout.gutter },
  locateButton: { borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.high },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: spacing.s20, paddingHorizontal: spacing.s20, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: colors.background, boxShadow: shadows.sheet },
  panelContent: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
}));
