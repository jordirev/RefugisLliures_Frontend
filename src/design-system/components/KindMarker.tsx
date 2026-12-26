import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { shadows, type RefugeKind } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { markerPaths } from '../icons/markerPaths';

const SIZES = { map: { size: 34, glyph: 24, border: 2.5 }, pin: { size: 44, glyph: 30, border: 3 }, picker: { size: 60, glyph: 36, border: 3 } };

/** Marca del mapa: `pin` assenyala un sol refugi i `picker` és la que es queda quieta mentre es mou el mapa. */
export function KindMarker({ kind = 'open', variant = 'map' }: { kind?: RefugeKind; variant?: keyof typeof SIZES }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { d, width } = markerPaths[kind];
  const { size, glyph, border } = SIZES[variant];
  return (
    <View style={[styles.marker, { width: size, height: size, borderRadius: size / 2, borderWidth: border, boxShadow: variant === 'map' ? shadows.marker : shadows.pin }]}>
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24"><Path d={d} fill="none" stroke={colors.textOnBrand} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" /></Svg>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({ marker: { borderColor: colors.surface, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' } }));
