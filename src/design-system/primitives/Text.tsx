import React from 'react';
import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { fontFamily, HEADING_VARIANTS, typography, type FontWeight, type TextVariant } from '../tokens';
import { themed, useThemed } from '../theme';

const tonesOf = themed((colors) => ({
  default: colors.text,
  soft: colors.textSoft,
  accent: colors.accentText,
  brand: colors.brandText,
  danger: colors.danger,
  warning: colors.warning,
  onBrand: colors.textOnBrand,
  onBrandSoft: colors.textOnBrandSoft,
  onDarkAccent: colors.accentOnDark,
} as const));

export type TextTone = keyof ReturnType<typeof tonesOf>;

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
  const tones = useThemed(tonesOf);
  const isHeading = HEADING_VARIANTS.includes(variant);
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={isHeading ? 1.4 : 1.8}
      {...rest}
      style={[
        typography[variant],
        { color: color ?? tones[tone] },
        weight ? { fontFamily: fontFamily[weight] } : null,
        align ? { textAlign: align } : null,
        numeric ? styles.numeric : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ numeric: { fontVariant: ['tabular-nums'] } });
