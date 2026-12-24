import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { KindMarker, Press, Text, radius, spacing, themed, useThemed, type RefugeKind } from '../../../design-system';

const TILE = 256;
const ZOOM = 14;
const HEIGHT = 168;
const project = (lat: number, lng: number) => {
  const scale = TILE * 2 ** ZOOM;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
};

/** Mapa quiet amb el refugi al mig: quatre imatges i una marca, sense cap WebView. */
export function StaticMap({ lat, lng, kind, label, onPress }: { lat: number; lng: number; kind: RefugeKind; label: string; onPress: () => void }) {
  const styles = useThemed(sheet);
  const [width, setWidth] = useState(0);
  const centre = project(lat, lng);
  const left = centre.x - width / 2;
  const top = centre.y - HEIGHT / 2;
  const tiles: { x: number; y: number }[] = [];
  if (width) {
    for (let x = Math.floor(left / TILE); x * TILE < left + width; x += 1) for (let y = Math.floor(top / TILE); y * TILE < top + HEIGHT; y += 1) tiles.push({ x, y });
  }
  return (
    <Press testID="static-map" feedback="fade" accessibilityLabel={label} onPress={onPress} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.map}>
      {tiles.map(({ x, y }) => (
        <Image key={`${x}-${y}`} source={{ uri: `https://a.tile.opentopomap.org/${ZOOM}/${x}/${y}.png` }} cachePolicy="disk" style={[styles.tile, { left: Math.round(x * TILE - left), top: Math.round(y * TILE - top) }]} />
      ))}
      <View pointerEvents="none" style={styles.shade} />
      <KindMarker variant="pin" kind={kind} />
      <Text variant="credit" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.credit}>© OpenStreetMap, OpenTopoMap</Text>
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  map: { height: HEIGHT, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAccent },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: colors.mapShade },
  tile: { position: 'absolute', width: TILE, height: TILE },
  credit: { position: 'absolute', left: spacing.s8, bottom: spacing.s8, paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.thumb / 2, overflow: 'hidden', backgroundColor: colors.attribution },
}));
