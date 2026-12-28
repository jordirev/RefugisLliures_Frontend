import React, { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { serverStatus } from '../../services/serverStatus';
import { isAuthAnswer } from '../../utils/authErrors';
import { useTranslation } from '../../hooks/useTranslation';
import { duration, layout, radius, shadows, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { useSnackbar } from './Feedback';
import { Icon, Press, SubmitHandledError, Text, useDelayed, useSubmitOwner, type IconName, type SubmitOptions } from '../primitives';

export type ButtonKind = 'primary' | 'secondary' | 'danger' | 'dangerSoft' | 'surface' | 'neutral' | 'plain';

interface Skin {
  background: string;
  text: string;
  shadow?: string;
  border?: string;
  pending: { background: string; text: string; border?: string };
}

const skinsOf = themed((colors): Record<ButtonKind, Skin> => ({
  primary: { background: colors.accent, text: colors.textOnBrand, pending: { background: colors.pending.primary, text: colors.accentText } },
  secondary: { background: colors.surfaceAccent, text: colors.brandText, pending: { background: colors.pending.secondary, text: colors.accentText } },
  danger: { background: colors.dangerFill, text: colors.textOnBrand, pending: { background: colors.pending.danger, text: colors.danger } },
  dangerSoft: {
    background: colors.dangerSoft,
    text: colors.danger,
    border: colors.danger,
    pending: { background: colors.pending.dangerSoft, text: colors.danger, border: colors.pending.dangerBorder },
  },
  surface: { background: colors.surface, text: colors.text, shadow: shadows.low, pending: { background: colors.pending.plain, text: colors.accentText } },
  neutral: { background: colors.segment, text: colors.text, pending: { background: colors.pending.plain, text: colors.accentText } },
  plain: { background: colors.transparent, text: colors.accentText, pending: { background: colors.pending.plain, text: colors.accentText } },
}));

export function Spinner({ color, size = 24 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View style={[reduced ? motion.pulse : motion.spin, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round">
        <Circle cx={12} cy={12} r={9} opacity={0.22} />
        <Path d="M12 3a9 9 0 0 1 9 9" />
      </Svg>
    </Animated.View>
  );
}

export function BusyIcon({ busy, name, size, color, spinnerColor = color, strokeWidth }: { busy?: boolean; name: IconName; size: number; color?: string; spinnerColor?: string; strokeWidth?: number }) {
  const colors = useColors();
  const waiting = useDelayed(!!busy);
  return waiting ? <Spinner color={spinnerColor ?? colors.accentText} size={size} /> : <Icon name={name} size={size} color={color} strokeWidth={strokeWidth} />;
}

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  leading?: React.ReactNode;
  small?: boolean;
  large?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}

export function Button({ label, onPress, kind = 'primary', icon, leading, small, large, disabled, busy, style, testID, accessibilityHint }: ButtonProps) {
  const skins = useThemed(skinsOf);
  const skin = skins[kind];
  const waiting = useDelayed(!!busy);
  const look = waiting ? skin.pending : skin;
  const border = waiting ? skin.pending.border : skin.border;
  return (
    <Press
      testID={testID}
      ownsSubmit={busy}
      disabled={disabled || busy}
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      style={[
        styles.button,
        small ? styles.small : null,
        large ? styles.large : null,
        { backgroundColor: look.background, boxShadow: waiting ? 'none' : skin.shadow ?? 'none' },
        border ? { borderWidth: 1.5, borderColor: border } : null,
        disabled && !busy ? styles.disabled : null,
        style,
      ]}
    >
      {/* `collapsable`: si Android refés aquesta vista mentre la pantalla es tanca, l'app peta */}
      <View collapsable={false} style={[styles.content, waiting ? styles.hidden : null]}>
        {leading}
        {icon ? <Icon name={icon} size={large ? 24 : 20} color={look.text} /> : null}
        <Text variant={large ? 'section' : small ? 'small' : 'body'} accessibilityRole="text" weight={large ? 'bold' : 'semibold'} color={look.text} align="center" style={styles.label}>
          {label}
        </Text>
      </View>
      {waiting ? (
        <View style={styles.spinner} pointerEvents="none" testID={testID ? `${testID}-spinner` : 'submit-spinner'}>
          <Spinner color={look.text} />
        </View>
      ) : null}
    </Press>
  );
}

export interface SubmitButtonProps extends Omit<ButtonProps, 'busy' | 'onPress'>, SubmitOptions {
  action: () => Promise<unknown>;
  validate?: () => boolean;
  retryLabel?: string;
}

export function useSendOrWarn() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  return async <T,>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (error) {
      if (isAuthAnswer(error)) throw error;
      if (!(await serverStatus.isUnreachable()) && (error as { code?: string })?.code !== 'network') throw error;
      show(t(serverStatus.get() === 'down' ? 'state.errorText' : 'state.errorOffline'), undefined, 'warning');
      throw new SubmitHandledError();
    }
  };
}

export function SubmitButton({ action, validate, onDone, errorText, timeoutMs, label, retryLabel, ...rest }: SubmitButtonProps) {
  const { t } = useTranslation();
  const id = useId();
  const { run, isBusy, failedId } = useSubmitOwner(id);
  const sendOrWarn = useSendOrWarn();
  return (
    <Button
      {...rest}
      busy={isBusy}
      label={failedId === id ? retryLabel ?? t('ds.retry') : label}
      onPress={() => {
        if (validate && !validate()) return;
        run(id, () => sendOrWarn(action), { onDone, errorText, timeoutMs });
      }}
    />
  );
}

// Animacions CSS de Reanimated: van a part perquè StyleSheet només valida estils normals
const motion = {
  spin: {
    animationName: { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } },
    animationDuration: duration.spinner,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
  },
  pulse: {
    animationName: { to: { opacity: 0.4 } },
    animationDuration: 700,
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
  },
} as any;

const styles = StyleSheet.create({
  button: {
    minHeight: layout.buttonHeight,
    paddingHorizontal: spacing.s20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: 64 },
  small: { minHeight: layout.touch, paddingHorizontal: spacing.s12 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s8 },
  label: { flexShrink: 1 },
  hidden: { opacity: 0 },
  disabled: { opacity: 0.45 },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
