import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useScheme } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { offlineMapRepository } from '../../../repositories';
import type { MapLayer } from '../ExplorerContext';
import { DEFAULT_VIEW, mapTheme, type MapArea, type MapEvent } from '../mapDocument';
import { MapFrame } from './MapFrame';
import type { MapFrameHandle } from './MapFrame.types';

interface ZoneMapProps {
  areas: MapArea[];
  selected: string | null;
  onSelect: (id: string) => void;
  layer: MapLayer | 'offline';
  /** Alçada que tapa el plafó de sota: la zona triada s'ha de veure sencera. */
  covered: number;
}

/** El mapa partit en rectangles, per triar quin tros es baixa. */
export function ZoneMap({ areas, selected, onSelect, layer, covered }: ZoneMapProps) {
  const { t } = useTranslation();
  const scheme = useScheme();
  const frame = useRef<MapFrameHandle>(null);
  const [ready, setReady] = useState(false);
  const [options] = useState(() => ({ view: DEFAULT_VIEW, layer, picker: false, scheme }));
  useEffect(() => {
    if (!ready) return;
    frame.current?.send({ type: 'theme', theme: mapTheme(scheme) });
    frame.current?.send({ type: 'areas', areas, selected, covered });
  }, [areas, covered, ready, scheme, selected]);
  const handle = (event: MapEvent) => {
    if (event.type === 'ready') setReady(true);
    else if (event.type === 'area') onSelect(event.id);
    else if (event.type === 'tile') void offlineMapRepository.readTile(event.z, event.x, event.y).catch(() => null).then((uri) => frame.current?.send({ type: 'tile', key: event.key, uri }));
  };
  return <View style={styles.map} testID="zone-map"><MapFrame ref={frame} options={options} onEvent={handle} title={t('explore.map')} /></View>;
}

const styles = StyleSheet.create({ map: { ...StyleSheet.absoluteFill } });
