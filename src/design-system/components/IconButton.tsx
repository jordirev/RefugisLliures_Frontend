import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTranslation } from '../../hooks/useTranslation';
import { duration, easeOut, layout, radius, shadows } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Icon, Press, useDelayed, type IconName } from '../primitives';
import { Spinner } from './Button';

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress?: () => void;
  look?: 'plain' | 'raised' | 'soft' | 'solid' | 'onDark';
  color?: string;
  size?: number;
  iconSize?: number;
  strokeWidth?: number;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const looksOf = themed((colors) => ({
  plain: { style: null, icon: colors.text },
  raised: { style: { backgroundColor: colors.surface, boxShadow: shadows.low }, icon: colors.text },
  soft: { style: { backgroundColor: colors.surfaceAccent }, icon: colors.accentText },
  solid: { style: { backgroundColor: colors.accent, boxShadow: shadows.low }, icon: colors.textOnBrand },
  onDark: { style: { backgroundColor: colors.onDarkControl }, icon: colors.textOnBrand },
} as const));

export function IconButton({ icon, label, onPress, look = 'plain', color, size = layout.touch, iconSize = 22, strokeWidth, busy, disabled, style, testID }: IconButtonProps) {
  const colors = useColors();
  const looks = useThemed(looksOf);
  const styles = useThemed(sheet);
  const skin = looks[look];
  const waiting = useDelayed(!!busy);
  return (
    <Press
      testID={testID}
      onPress={onPress}
      disabled={disabled || busy}
      ownsSubmit={busy}
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy, disabled: !!disabled || !!busy }}
      style={[
        styles.button,
        { width: size, height: size },
        skin.style,
        waiting ? { backgroundColor: colors.pending.primary, boxShadow: 'none' } : null,
        disabled && !busy ? styles.disabled : null,
        style,
      ]}
    >
      {waiting ? (
        <Spinner color={colors.accentText} size={22} />
      ) : (
        <Icon name={icon} size={iconSize} color={color ?? skin.icon} strokeWidth={strokeWidth} />
      )}
    </Press>
  );
}

interface HeartButtonProps {
  saved: boolean;
  onToggle: () => void;
  style?: StyleProp<ViewStyle>;
  size?: number;
  testID?: string;
}

export function HeartButton({ saved, onToggle, style, size = layout.touch, testID }: HeartButtonProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [beat, setBeat] = useState(0);
  const previous = useRef(saved);
  const touched = useRef(false);
  useEffect(() => {
    if (saved && !previous.current && touched.current) setBeat((n) => n + 1);
    previous.current = saved;
  }, [saved]);
  const beating = beat > 0 && saved && !reduced;

  return (
    <Press
      testID={testID}
      accessibilityLabel={t(saved ? 'ds.unsave' : 'ds.save')}
      accessibilityState={{ selected: saved }}
      onPress={() => {
        touched.current = true;
        if (!saved) Haptics.selectionAsync().catch(() => undefined);
        onToggle();
      }}
      style={[styles.button, { width: size, height: size }, style]}
    >
      {beating ? <Animated.View key={`ring-${beat}`} style={[styles.ring, motion.ring]} pointerEvents="none" /> : null}
      <Animated.View key={`heart-${beating ? beat : 0}`} style={beating ? motion.beat : null}>
        <Icon name="heart" size={24} color={saved ? colors.accentText : colors.textSoft} fill={saved ? colors.accentText : 'none'} />
      </Animated.View>
    </Press>
  );
}

export function VisitedButton({ label, onPress, style, testID }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Press testID={testID} accessibilityLabel={label} onPress={onPress} style={[styles.button, styles.visited, style]}>
      <View style={styles.badge}><Icon name="check" size={16} color={colors.surface} strokeWidth={2.6} /></View>
    </Press>
  );
}

// Animacions CSS de Reanimated: van a part perquè StyleSheet només valida estils normals
const motion = {
  ring: {
    animationName: { from: { transform: [{ scale: 0.55 }], opacity: 0.45 }, to: { transform: [{ scale: 1.15 }], opacity: 0 } },
    animationDuration: duration.ring,
    animationTimingFunction: easeOut,
  },
  beat: {
    animationName: { '0%': { transform: [{ scale: 0.78 }] }, '45%': { transform: [{ scale: 1.18 }] }, '100%': { transform: [{ scale: 1 }] } },
    animationDuration: duration.heart,
    animationTimingFunction: easeOut,
  },
} as any;

const sheet = themed((colors) => StyleSheet.create({
  button: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  disabled: { opacity: 0.4 },
  visited: { width: layout.touch, height: layout.touch },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentText },
  ring: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.accentText,
    opacity: 0,
  },
}));
