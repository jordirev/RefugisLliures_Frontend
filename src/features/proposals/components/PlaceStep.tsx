import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, Column, Field, Icon, IconButton, KindMarker, Row, Steps, Text, duration, easeOut, layout, radius, shadows, spacing, useGoBack, useScreenInsets, useSnackbar, themed, useColors, useThemed, type StepItem } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { useExplorer } from '../../map';
import { RefugeMap } from '../../map/components/RefugeMap';
import { Attribution } from '../../map/components/MapOverlay';
import { DEFAULT_VIEW } from '../../map/mapDocument';
import { useOfflineMap } from '../../map/offlineMap';
import type { MapFocus } from '../../map/ExplorerContext';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { distanceKm } from '../../shared/refugeView';
import { parseCoordinates, type RefugeDraft } from '../refugeDraft';

const NEAR_KM = 0.5;
/** En una pantalla baixa, a dalt no hi caben el crèdit i l'ajuda alhora. */
const SHORT = 640;
const DECIMALS = 5;
/** El mapa arrodoneix a píxels: per sota d'això, el punt és el que s'ha escrit. */
const SAME_POINT_KM = 0.005;

interface PlaceStepProps {
  draft: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  steps: readonly StepItem[];
  /** Refugi proper que ja s'ha dit que no és el mateix. */
  dismissedId: string | null;
  onNext: (nearId: string | null) => void;
  onSame: (refuge: Location) => void;
}

/** Pas 1: es mou el mapa i la marca queda quieta. Si ja hi ha un refugi a prop, es pregunta si és el mateix. */
export function PlaceStep({ draft, onChange, steps, dismissedId, onNext, onSame }: PlaceStepProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { height } = useWindowDimensions();
  const { top, bottom } = useScreenInsets();
  const { show } = useSnackbar();
  const { all, isOffline, userLocation, locate } = useExplorer();
  const { status } = useOfflineMap();
  // Per situar un refugi cal veure el relleu
  const layer = isOffline && status ? 'offline' : 'topo';
  const [panel, setPanel] = useState(240);
  const [header, setHeader] = useState(120);
  const [locating, setLocating] = useState(false);
  const [touched, setTouched] = useState(!!draft.latitude);
  const [showError, setShowError] = useState(false);
  const typed = useRef<ReturnType<typeof parseCoordinates>>(null);
  const start = parseCoordinates(draft);
  const [focus, setFocus] = useState<MapFocus>(() =>
    start ? { id: 1, lat: start.lat, lng: start.long, zoom: 15 } : userLocation ? { id: 1, lat: userLocation.latitude, lng: userLocation.longitude, zoom: 14 } : { id: 1, ...DEFAULT_VIEW });

  const coordinates = parseCoordinates(draft);
  const near = useMemo(() => {
    if (!coordinates || !touched) return null;
    const from = { latitude: coordinates.lat, longitude: coordinates.long };
    const [closest] = all.map((refuge) => ({ refuge, km: distanceKm(from, refuge.coord) })).filter(({ km }) => km < NEAR_KM).sort((a, b) => a.km - b.km);
    return closest && closest.refuge.id !== dismissedId ? closest : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, coordinates?.lat, coordinates?.long, dismissedId, touched]);

  const moved = (lat: number, lng: number) => {
    // El mapa ha arribat on deien les coordenades escrites: no s'han de tornar a omplir
    const arrived = typed.current && distanceKm({ latitude: lat, longitude: lng }, typed.current) < SAME_POINT_KM;
    if (arrived) return;
    typed.current = null;
    const next = { latitude: lat.toFixed(DECIMALS), longitude: lng.toFixed(DECIMALS) };
    // El primer avís del mapa és on s'ha obert, no un lloc triat
    if (draft.latitude && (next.latitude !== draft.latitude || next.longitude !== draft.longitude)) setTouched(true);
    setShowError(false);
    onChange(next);
  };
  const goTyped = () => {
    if (!coordinates) return;
    if (typed.current?.lat === coordinates.lat && typed.current.long === coordinates.long) return;
    typed.current = coordinates;
    setTouched(true);
    setFocus((current) => ({ id: current.id + 1, lat: coordinates.lat, lng: coordinates.long, zoom: Math.max(15, current.zoom) }));
  };
  const findMe = async () => {
    setLocating(true);
    const found = await locate().catch(() => null);
    setLocating(false);
    if (!found) show(t('explore.locateDenied'), undefined, 'warning');
    else setFocus((current) => ({ id: current.id + 1, lat: found.latitude, lng: found.longitude, zoom: 15 }));
  };
  const next = () => (coordinates ? onNext(near?.refuge.id ?? null) : setShowError(true));
  // Si el tauler puja, el mapa puja amb ell perquè la marca no quedi mai amagada
  const lift = Math.max(0, Math.min(height / 2 - header - top - 80, height / 2 - (height - panel - 44)));
  const error = showError ? t('newRefuge.coordError') : null;
  const typing = { keyboardType: 'numbers-and-punctuation' as const, autoCorrect: false, onBlur: goTyped, onSubmitEditing: goTyped };

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.motion, { transform: [{ translateY: -lift }] }]}>
        <RefugeMap refuges={all} focus={focus} layer={layer} userLocation={userLocation} onMove={moved} />
        <View style={styles.pin} pointerEvents="none">
          <KindMarker variant="picker" kind={draft.kind} />
          <View style={styles.stem} />
          <View style={styles.shadow} />
          {!touched ? <View style={styles.hintBox}><Text variant="small" weight="semibold" tone="onBrand" style={styles.hint}>{t('newRefuge.moveMap')}</Text></View> : null}
        </View>
      </Animated.View>
      <View style={[styles.header, { top: top - 8 }]} onLayout={(event) => setHeader(event.nativeEvent.layout.height)}>
        <Row gap={spacing.s4} style={styles.headerRow}>
          <IconButton testID="header-back" icon="close" label={t('newRefuge.close')} onPress={goBack} />
          <Column flex={1}>
            <Text variant="card" accessibilityRole="header" align="center">{t('newRefuge.title')}</Text>
            <Text variant="caption" tone="soft" align="center">{t('newRefuge.step', { step: 1, total: steps.length })}</Text>
          </Column>
          <View style={styles.headerSide} />
        </Row>
        <Steps steps={steps} current={0} style={styles.steps} />
      </View>
      <View style={[styles.credit, height < SHORT ? { bottom: panel + spacing.s12 } : { top: top + header + 20 }]}><Attribution layer="topo" /></View>
      <View style={[styles.locate, { bottom: panel + spacing.s12 }]}><IconButton testID="pick-locate" icon="locate" size={50} busy={locating} label={t('explore.locate')} onPress={findMe} style={styles.locateButton} /></View>
      <View style={[styles.panel, { paddingBottom: bottom }]} onLayout={(event) => setPanel(event.nativeEvent.layout.height)}>
        <Column gap={spacing.s16} style={styles.panelContent}>
          {near ? (
            <Column gap={spacing.s10}>
              <Row gap={spacing.s10}><Icon name="warning" size={22} color={colors.warning} /><Text variant="card" style={styles.flex}>{t('newRefuge.nearTitle', { distance: Math.max(10, Math.round(near.km * 100) * 10) })}</Text></Row>
              <RefugeListItem refuge={near.refuge} />
            </Column>
          ) : null}
          <Row gap={spacing.s10} align="flex-start">
            <View style={styles.flex}><Field testID="latitude" label={t('newRefuge.latitude')} value={draft.latitude} onChangeText={(latitude) => onChange({ latitude: latitude.replace(',', '.') })} {...typing} /></View>
            <View style={styles.flex}><Field testID="longitude" label={t('newRefuge.longitude')} value={draft.longitude} onChangeText={(longitude) => onChange({ longitude: longitude.replace(',', '.') })} {...typing} /></View>
          </Row>
          {error ? <Text variant="small" tone="danger" accessibilityRole="alert">{error}</Text> : null}
          {near ? (
            <Column gap={spacing.s10}>
              <Button testID="near-same" label={t('newRefuge.nearYes')} onPress={() => onSame(near.refuge)} />
              <Button testID="near-other" kind="secondary" label={t('newRefuge.nearNo')} onPress={next} />
            </Column>
          ) : <Button testID="place-here" label={t('newRefuge.here')} onPress={next} />}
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
  steps: { paddingTop: spacing.s4, paddingHorizontal: spacing.s12, paddingBottom: spacing.s2 },
  credit: { position: 'absolute', left: spacing.s12, right: 90, flexDirection: 'row' },
  locate: { position: 'absolute', right: layout.gutter },
  locateButton: { borderRadius: radius.pill, backgroundColor: colors.material, boxShadow: shadows.high },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: spacing.s20, paddingHorizontal: spacing.s20, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: colors.background, boxShadow: shadows.sheet },
  panelContent: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
}));
