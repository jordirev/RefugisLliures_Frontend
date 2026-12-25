import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DangerLevel } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Text } from '../primitives';

/** La neu que baixa: gens al nivell 1, i cada nivell una llengua més ampla i més llarga. */
const SLIDE: Record<DangerLevel, string | null> = {
  1: null,
  2: 'M20 4 L23.2 9.4 L20.8 10.6 L18.6 7.8 Z',
  3: 'M20 4 L26.2 14.4 L22.6 15.8 L20.6 11.8 L18 8 Z',
  4: 'M20 4 L30 20.8 L25.6 22 L23.4 17.4 L20.8 14.4 L17.4 8.6 Z',
  5: 'M20 4 L35 29.2 L29.4 30.4 L27 24.6 L23.4 21.4 L21.6 15.8 L17 9.2 Z',
};
const PEAK = 'M18.2 3.1 a2.1 2.1 0 0 1 3.6 0 L37.6 30 a2 2 0 0 1 -1.7 3 H4.1 a2 2 0 0 1 -1.7 -3 Z';

/**
 * Nivell de perill d'allaus, com als butlletins: una muntanya del color de l'escala europea
 * amb la neu que baixa, més com més perill. Sempre porta el número, perquè no depengui només del color.
 */
export function DangerMark({ level, size = 34 }: { level: DangerLevel; size?: number }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { ground, text } = colors.avalanche[level];
  const slide = SLIDE[level];
  const number = Math.round(size * 0.44);
  return (
    <View style={{ width: size, height: size * 0.88 }}>
      <Svg width={size} height={size * 0.88} viewBox="0 0 40 35.2">
        <Path d={PEAK} fill={ground} stroke={colors.textSoft} strokeWidth={1} strokeLinejoin="round" />
        {slide ? <Path d={slide} fill={colors.snow} stroke={colors.textSoft} strokeWidth={0.8} strokeLinejoin="round" /> : null}
      </Svg>
      <Text weight="bold" align="center" maxFontSizeMultiplier={1} style={[styles.number, { color: text, fontSize: number, lineHeight: number + 2, right: size * (level > 3 ? 0.2 : 0.04) }]}>{level}</Text>
    </View>
  );
}

const sheet = themed(() => StyleSheet.create({ number: { position: 'absolute', left: 0, bottom: 1 } }));
