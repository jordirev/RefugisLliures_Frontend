import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useScheme } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { offlineMapRepository, type UserCoordinates } from '../../../repositories';
import { kindOf } from '../../shared/refugeView';
import type { MapFocus, MapLayer, Representation } from '../ExplorerContext';
import { DEFAULT_VIEW, mapTheme, type MapEvent, type MapZone } from '../mapDocument';
import { MapFrame } from './MapFrame';
import type { MapFrameHandle } from './MapFrame.types';

interface RefugeMapProps {
  refuges?: readonly Location[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  focus?: MapFocus | null;
  layer: MapLayer | 'offline';
  representation?: Representation;
  userLocation?: UserCoordinates | null;
  /** Zones d'allaus que es pinten sota els refugis. */
  zones?: readonly MapZone[];
  /** Mode de tria: diu on és el centre cada cop que el mapa s'atura. */
  onMove?: (lat: number, lng: number) => void;
  /** Diu si el punt de l'usuari es veu al tros de mapa que hi ha a la pantalla. */
  onUserSeen?: (seen: boolean) => void;
}
const NONE: readonly Location[] = [];
const NO_ZONES: readonly MapZone[] = [];

/** Mapa de refugis. Tradueix els canvis de les propietats en missatges per a la pàgina de Leaflet. */
export function RefugeMap({ refuges = NONE, selectedId = null, onSelect, focus, layer, representation = 'cluster', userLocation, zones = NO_ZONES, onMove, onUserSeen }: RefugeMapProps) {
  const { t } = useTranslation();
  const scheme = useScheme();
  const frame = useRef<MapFrameHandle>(null);
  const [ready, setReady] = useState(false);
  const [options] = useState(() => ({ view: focus ?? DEFAULT_VIEW, layer, picker: !!onMove, scheme }));
  const lastScheme = useRef(scheme);
  const lastFocus = useRef(focus?.id);
  const lastLayer = useRef(layer);
  const points = useMemo(
    () => refuges.filter(({ coord }) => coord && (coord.lat || coord.long)).map((refuge) => ({ id: refuge.id, lat: refuge.coord.lat, lng: refuge.coord.long, kind: kindOf(refuge.type), name: refuge.name })),
    [refuges],
  );
  const send = useCallback((command: Parameters<MapFrameHandle['send']>[0]) => frame.current?.send(command), []);

  useEffect(() => {
    if (ready) send({ type: 'points', points, representation });
  }, [points, ready, representation, send]);
  useEffect(() => {
    if (ready && focus && focus.id !== lastFocus.current) send({ type: 'view', lat: focus.lat, lng: focus.lng, zoom: focus.zoom });
    if (ready) lastFocus.current = focus?.id;
  }, [focus, ready, send]);
  useEffect(() => {
    if (ready) send({ type: 'select', id: selectedId });
  }, [points, ready, selectedId, send]);
  useEffect(() => {
    if (!ready || layer === lastLayer.current) return;
    lastLayer.current = layer;
    send({ type: 'layer', layer });
  }, [layer, ready, send]);
  useEffect(() => {
    if (!ready || scheme === lastScheme.current) return;
    lastScheme.current = scheme;
    send({ type: 'theme', theme: mapTheme(scheme) });
  }, [ready, scheme, send]);
  useEffect(() => {
    if (ready) send({ type: 'user', at: userLocation ? { lat: userLocation.latitude, lng: userLocation.longitude } : null });
  }, [ready, send, userLocation]);

  const painted = useRef(NO_ZONES);
  useEffect(() => {
    if (!ready || (!zones.length && !painted.current.length)) return;
    painted.current = zones;
    // El color de la vora ve del tema: en canviar-lo, les zones es tornen a pintar
    send({ type: 'zones', zones: [...zones] });
  }, [ready, scheme, send, zones]);

  const handle = (event: MapEvent) => {
    if (event.type === 'ready') setReady(true);
    else if (event.type === 'select') onSelect?.(event.id);
    else if (event.type === 'background') onSelect?.(null);
    else if (event.type === 'user-seen') onUserSeen?.(event.seen);
    else if (event.type === 'move') onMove?.(event.lat, event.lng);
    else if (event.type === 'tile') void offlineMapRepository.readTile(event.z, event.x, event.y).catch(() => null).then((uri) => send({ type: 'tile', key: event.key, uri }));
  };
  return <View style={styles.map} testID="refuge-map"><MapFrame ref={frame} options={options} onEvent={handle} title={t('explore.map')} /></View>;
}

const styles = StyleSheet.create({ map: { ...StyleSheet.absoluteFill } });
