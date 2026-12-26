import React, { createContext, useContext, useId, useMemo, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { duration, easeFoldAway, easeOut, spacing } from '../tokens';
import { useColors } from '../theme';
import { Column, Icon, Press, Text, type IconName } from '../primitives';
import { useRevealOnOpen } from './reveal';

/**
 * Obre i tanca el contingut cap avall. Tancat, no es pot tocar ni el llegeix el lector de pantalla.
 * `gap` és la separació de la columna que el conté, perquè tancat no hi deixi un forat.
 * `lazy` no pinta el contingut fins que s'obre: per a llistes llargues.
 */
export function Fold({ open, gap = 0, lazy, children }: { open: boolean; gap?: number; lazy?: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [height, setHeight] = useState<number | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open && !wasOpen) setWasOpen(true);
  return (
    <Animated.View
      style={[styles.clip, reduced ? null : open ? styles.unfold : styles.foldAway, { height: open ? height ?? undefined : 0, opacity: open ? 1 : 0, marginTop: open ? 0 : -gap }]}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!open}
    >
      <View style={height === null && open ? null : styles.measure} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        {lazy && !wasOpen ? null : children}
      </View>
    </Animated.View>
  );
}

/** Fletxa que gira quan s'obre el que té a sota. */
export function Caret({ open, size = 18, color }: { open: boolean; size?: number; color?: string }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  return (
    <Animated.View style={[reduced ? null : open ? styles.turn : styles.turnBack, { transform: [{ rotate: open ? '180deg' : '0deg' }] }]}>
      <Icon name="chevronDown" size={size} color={color ?? colors.textSoft} strokeWidth={2} />
    </Animated.View>
  );
}

const AccordionContext = createContext<{ openId: string | null; setOpenId: (id: string | null) => void } | null>(null);

/** Els `DisclosureRow` de dins s'obren d'un en un: en obrir-ne un es tanca el que hi havia. El porta cada `Body`. */
export function Accordion({ children }: { children: React.ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const value = useMemo(() => ({ openId, setOpenId }), [openId]);
  return <AccordionContext.Provider value={value}>{children}</AccordionContext.Provider>;
}

interface DisclosureRowProps { title: string; subtitle?: string; /** «Més opcions»: en verd i amb la fletxa davant. */ more?: boolean; icon?: IconName; children: React.ReactNode; testID?: string }

export function DisclosureRow({ title, subtitle, icon, more, children, testID }: DisclosureRowProps) {
  const colors = useColors();
  const id = useId();
  const accordion = useContext(AccordionContext);
  const [openAlone, setOpenAlone] = useState(false);
  const open = accordion ? accordion.openId === id : openAlone;
  const row = useRevealOnOpen(open);
  const toggle = () => (accordion ? accordion.setOpenId(open ? null : id) : setOpenAlone(!open));
  return (
    <View ref={row} collapsable={false}>
      <Press testID={testID} feedback="fade" onPress={() => { Keyboard.dismiss(); toggle(); }} accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} accessibilityState={{ expanded: open }} style={styles.row}>
        {more ? <Caret open={open} color={colors.accentText} /> : icon ? <Icon name={icon} size={22} color={colors.accentText} /> : null}
        <Column flex={1} gap={1}>
          <Text weight={more ? 'semibold' : 'medium'} tone={more ? 'accent' : 'default'}>{title}</Text>
          {subtitle ? <Text variant="small" tone="soft">{subtitle}</Text> : null}
        </Column>
        {more ? null : <Caret open={open} />}
      </Press>
      <Fold open={open}>{children}</Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  measure: { position: 'absolute', left: 0, right: 0, top: 0 },
  unfold: { transitionProperty: ['height', 'opacity', 'marginTop'], transitionDuration: [duration.fold, duration.color, duration.fold], transitionTimingFunction: easeOut } as any,
  foldAway: { transitionProperty: ['height', 'opacity', 'marginTop'], transitionDuration: duration.foldAway, transitionTimingFunction: easeFoldAway } as any,
  turnBack: { transitionProperty: 'transform', transitionDuration: duration.foldAway, transitionTimingFunction: easeFoldAway } as any,
  turn: { transitionProperty: 'transform', transitionDuration: duration.fold, transitionTimingFunction: easeOut } as any,
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s10, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
});
