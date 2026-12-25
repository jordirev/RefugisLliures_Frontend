import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { DangerLevel } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Text } from '../primitives';

/** Nivell de perill d'allaus: el color de l'escala europea i sempre el número, perquè no depengui només del color. */
export function DangerMark({ level, size = 30 }: { level: DangerLevel; size?: number }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { ground, text } = colors.avalanche[level];
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size / 4, backgroundColor: ground }]}>
      <Text variant={size < 26 ? 'small' : 'body'} weight="bold" maxFontSizeMultiplier={1} style={{ color: text }}>{level}</Text>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.textSoft },
}));
