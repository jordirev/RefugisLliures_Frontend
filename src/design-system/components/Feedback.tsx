import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from '../../hooks/useTranslation';
import { duration, EASE_OUT_POINTS, easeOut, radius, shadows, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Row, Text, type IconName } from '../primitives';
import { TextAction } from './Card';

const notesOf = themed((colors) => ({
  info: { background: colors.surfaceAccent, color: colors.accentText, icon: 'info' },
  warning: { background: colors.warningSoft, color: colors.warning, icon: 'warning' },
  error: { background: colors.dangerSoft, color: colors.danger, icon: 'warning' },
  success: { background: colors.surfaceAccent, color: colors.accentText, icon: 'check' },
}) as const satisfies Record<string, { background: string; color: string; icon: IconName }>);

export function Note({ title, text, kind = 'info', icon }: { title?: string; text: string; kind?: keyof ReturnType<typeof notesOf>; icon?: IconName }) {
  const notes = useThemed(notesOf);
  const styles = useThemed(sheet);
  const skin = notes[kind];
  return (
    <View accessible={!!title} accessibilityLabel={title ? `${title}. ${text}` : undefined} style={[styles.note, { backgroundColor: skin.background }]} accessibilityRole={kind === 'error' ? 'alert' : undefined} accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'none'}>
      <Icon name={icon ?? skin.icon} size={20} color={skin.color} />
      <Column flex={1} gap={spacing.s2}>
        {title ? <Text variant="small" weight="semibold">{title}</Text> : null}
        <Text variant="small">{text}</Text>
      </Column>
    </View>
  );
}

export type SnackbarKind = 'done' | 'warning';

const glide = Easing.bezier(...EASE_OUT_POINTS);

export function Snackbar({ text, kind = 'done', action, onAction, lift = 0 }: { text: string; kind?: SnackbarKind; action?: string; onAction?: () => void; lift?: number }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(duration.snack) : FadeInDown.duration(duration.snack).easing(glide)}
      exiting={reduced ? FadeOut.duration(duration.snackOut) : FadeOutDown.duration(duration.snackOut)}
      style={[styles.snack, action ? null : styles.snackAlone, { marginBottom: lift }]}
      accessibilityLiveRegion="polite"
    >
      <Icon name={kind === 'done' ? 'check' : 'warning'} size={20} color={colors.accentOnDark} strokeWidth={2.2} />
      <Text variant="small" weight="medium" tone="onBrand" style={styles.flex}>{text}</Text>
      {action ? <View style={styles.snackAction}><TextAction label={action} tone="onDarkAccent" onPress={onAction} testID="snackbar-action" /></View> : null}
    </Animated.View>
  );
}

type Anchor = React.RefObject<React.ComponentRef<typeof View> | null>;
interface Message { id: number; text: string; undo?: () => void; kind: SnackbarKind; stays: boolean; above?: Anchor }
interface SnackbarOptions { stays?: boolean; ms?: number; above?: Anchor }
interface SnackbarApi { messages: readonly Message[]; message: Message | null; show: (text: string, undo?: () => void, kind?: SnackbarKind, options?: SnackbarOptions) => () => void; close: (id: number) => void; hide: () => void }
const SnackbarContext = createContext<SnackbarApi>({ messages: [], message: null, show: () => () => undefined, close: () => undefined, hide: () => undefined });
const SNACKBAR_MS = 5000;

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<readonly Message[]>([]);
  const lastId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const close = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setMessages((all) => all.filter((item) => item.id !== id));
  }, []);
  const show = useCallback((text: string, undo?: () => void, kind: SnackbarKind = 'done', { stays = false, ms = SNACKBAR_MS, above }: SnackbarOptions = {}) => {
    const id = ++lastId.current;
    timers.current.set(id, setTimeout(() => close(id), ms));
    setMessages((all) => [...all.filter((item) => item.stays), { id, text, undo, kind, stays, above }]);
    AccessibilityInfo.announceForAccessibility?.(text);
    return () => close(id);
  }, [close]);
  const hide = useCallback(() => setMessages((all) => all.slice(0, -1)), []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);
  const api = useMemo(() => ({ messages, message: messages[messages.length - 1] ?? null, show, close, hide }), [messages, show, close, hide]);
  return <SnackbarContext.Provider value={api}>{children}</SnackbarContext.Provider>;
}
export const useSnackbar = () => useContext(SnackbarContext);

function HostedSnackbar({ message: { id, text, kind, undo, above }, host }: { message: Message; host: Anchor }) {
  const { t } = useTranslation();
  const { close } = useSnackbar();
  const [lift, setLift] = useState(0);
  useLayoutEffect(() => {
    above?.current?.measureInWindow((_x, top) => {
      host.current?.measureInWindow((_left, y, _width, height) => setLift(Math.max(0, y + height - top + spacing.s8)));
    });
  }, [above, host]);
  return <Snackbar text={text} kind={kind} lift={lift} action={undo ? t('ds.undo') : undefined} onAction={() => { undo?.(); close(id); }} />;
}

export function SnackbarHost({ bottom }: { bottom: number }) {
  const styles = useThemed(sheet);
  const { messages } = useSnackbar();
  const host = useRef<React.ComponentRef<typeof View>>(null);
  return (
    <View ref={host} collapsable={false} style={[styles.host, { bottom }]} pointerEvents="box-none">
      {messages.map((message) => <HostedSnackbar key={message.id} message={message} host={host} />)}
    </View>
  );
}

export function ProgressBar({ progress, label, testID }: { progress: number; label?: string; testID?: string }) {
  const styles = useThemed(sheet);
  const now = Math.round(progress * 100);
  return (
    <View testID={testID} style={styles.track} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now }}>
      <Animated.View style={[styles.progress, motion.advance, { transform: [{ translateX: `${now - 100}%` }] }]} />
    </View>
  );
}

export function Skeleton({ width, height, rounded = 8 }: { width: DimensionValue; height: number; rounded?: number }) {
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  return <Animated.View style={[styles.skeleton, reduced ? null : motion.pulse, { width, height, borderRadius: rounded }]} />;
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s8} accessible accessibilityLabel={t('ds.loading')}>
      {Array.from({ length: count }, (_, index) => (
        <Row key={index} gap={spacing.s14} style={styles.skeletonCard}>
          <Skeleton width={88} height={88} rounded={radius.thumb} />
          <Column gap={spacing.s10} flex={1}>
            <Skeleton width="68%" height={17} />
            <Skeleton width="44%" height={13} />
            <Skeleton width="76%" height={13} />
          </Column>
        </Row>
      ))}
    </Column>
  );
}

export function CheckBadge({ size = 36, animated = true }: { size?: number; animated?: boolean }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  return (
    <Animated.View style={[styles.check, { width: size, height: size, borderRadius: size / 2 }, animated && !reduced ? motion.popIn : null]}>
      <Icon name="check" size={size * 0.56} color={colors.textOnBrand} strokeWidth={2.6} />
    </Animated.View>
  );
}

// Animacions CSS de Reanimated: van a part perquè StyleSheet només valida estils normals
const motion = {
  advance: { transitionProperty: 'transform', transitionDuration: duration.pill, transitionTimingFunction: easeOut },
  pulse: { animationName: { to: { opacity: 0.5 } }, animationDuration: duration.skeleton, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' },
  popIn: { animationName: { from: { transform: [{ scale: 0.6 }], opacity: 0 } }, animationDuration: duration.check, animationTimingFunction: easeOut },
} as any;

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  note: { flexDirection: 'row', gap: spacing.s10, paddingVertical: spacing.s14, paddingHorizontal: spacing.s16, borderRadius: radius.note },
  snack: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingVertical: spacing.s4, paddingLeft: 18, paddingRight: spacing.s8,
    borderRadius: 26, backgroundColor: colors.brandDark, boxShadow: shadows.high,
  },
  snackAlone: { paddingVertical: spacing.s10, paddingRight: 18 },
  snackAction: { paddingHorizontal: spacing.s14 },
  host: { position: 'absolute', left: spacing.s16, right: spacing.s16, maxWidth: 568, alignSelf: 'center', marginHorizontal: 'auto', gap: spacing.s8 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  progress: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  skeleton: { backgroundColor: colors.skeleton },
  skeletonCard: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.s10 },
  check: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
}));
