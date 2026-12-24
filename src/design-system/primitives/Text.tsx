import React from 'react';
import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { colors, fontFamily, HEADING_VARIANTS, typography, type FontWeight, type TextVariant } from '../tokens';

const TONES = {
  default: colors.text,
  soft: colors.textSoft,
  accent: colors.accentText,
  brand: colors.brandDark,
  danger: colors.danger,
  warning: colors.warning,
  onBrand: colors.textOnBrand,
  onBrandSoft: colors.textOnBrandSoft,
  onDarkAccent: colors.accentOnDark,
} as const;

export type TextTone = keyof typeof TONES;

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  weight?: FontWeight;
  tone?: TextTone;
  color?: string;
  align?: TextStyle['textAlign'];
  /** Xifres de la mateixa amplada: els números no ballen en canviar. */
  numeric?: boolean;
}

/** Tot el text de l'app. La mida surt de l'escala; no s'escriuen `fontSize` fora d'aquí. */
export function Text({ variant = 'body', weight, tone = 'default', color, align, numeric, style, ...rest }: TextProps) {
  const isHeading = HEADING_VARIANTS.includes(variant);
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={isHeading ? 1.4 : 1.8}
      {...rest}
      style={[
        typography[variant],
        { color: color ?? TONES[tone] },
        weight ? { fontFamily: fontFamily[weight] } : null,
        align ? { textAlign: align } : null,
        numeric ? styles.numeric : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ numeric: { fontVariant: ['tabular-nums'] } });
