import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { KindMarker, Press, Text, radius, spacing, themed, useThemed, type RefugeKind } from '../../../design-system';
import { offlineMapRepository } from '../../../repositories';
import { TILE_SIZE, TILE_ZOOM, tilesAround, type PlacedTile } from '../../shared/mapTiles';

const HEIGHT = 168;

/** Una peça del mapa. Si no es pot baixar, surt la de la zona desada al telèfon. */
function Tile({ x, y, url, left, top }: PlacedTile) {
  const styles = useThemed(sheet);
  const [saved, setSaved] = useState<string | null>(null);
  const useSaved = () => {
    if (!saved) void offlineMapRepository.readTile(TILE_ZOOM, x, y).then(setSaved, () => undefined);
  };
  return <Image testID="static-map-tile" source={{ uri: saved ?? url }} cachePolicy={saved ? 'none' : 'disk'} onError={useSaved} style={[styles.tile, { left, top }]} />;
}

/** Mapa quiet amb el refugi al mig: quatre imatges i una marca, sense cap WebView. */
export function StaticMap({ lat, lng, kind, label, onPress }: { lat: number; lng: number; kind: RefugeKind; label: string; onPress: () => void }) {
  const styles = useThemed(sheet);
  const [width, setWidth] = useState(0);
  return (
    <Press testID="static-map" feedback="fade" accessibilityLabel={label} onPress={onPress} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.map}>
      {tilesAround(lat, lng, width, HEIGHT).map((tile) => <Tile key={tile.id} {...tile} />)}
      <View pointerEvents="none" style={styles.shade} />
      <KindMarker variant="pin" kind={kind} />
      <Text variant="credit" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.credit}>© OpenStreetMap, OpenTopoMap</Text>
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  map: { height: HEIGHT, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAccent },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: colors.mapShade },
  tile: { position: 'absolute', width: TILE_SIZE, height: TILE_SIZE },
  credit: { position: 'absolute', left: spacing.s8, bottom: spacing.s8, paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.thumb / 2, overflow: 'hidden', backgroundColor: colors.attribution },
}));
