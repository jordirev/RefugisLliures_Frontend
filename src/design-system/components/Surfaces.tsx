import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { alpha, breakpoints, duration, easeOut, radius, shadows, spacing, themes } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Press, Text, type IconName } from '../primitives';
import Contours from '../../assets/images/contours.svg';
import { Card } from './Card';
import { LightStatusBar } from './Screen';

const logo = require('../../assets/images/logo-white.png');

export function ContourBackground({ strength = 0.32, fade = true }: { strength?: number; fade?: boolean }) {
  const colors = useColors();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Contours width="100%" height="100%" preserveAspectRatio="xMidYMin slice" opacity={strength} />
      {fade ? <LinearGradient colors={[alpha(colors.brandDark, 0), alpha(colors.brandDark, 0.55), colors.brandDark]} locations={[0, 0.4, 0.82]} style={StyleSheet.absoluteFill} /> : null}
    </View>
  );
}

export function BottomFade({ height = 210 }: { height?: number }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return <LinearGradient pointerEvents="none" colors={[alpha(colors.background, 0), colors.background]} locations={[0, 0.58]} style={[styles.fade, { height }]} />;
}

export function PhotoCaption({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <View>
      <LinearGradient pointerEvents="none" colors={[colors.photoShadeClear, colors.photoShade]} style={styles.captionFade} />
      <LinearGradient colors={[colors.photoShade, colors.photoShadeDeep]} style={styles.caption}>{children}</LinearGradient>
    </View>
  );
}

export function Hero({ height, fill, children, top }: { height: number; fill?: boolean; children: React.ReactNode; top?: React.ReactNode }) {
  const styles = useThemed(sheet);
  return (
    <View style={[styles.hero, { minHeight: height }, fill ? styles.fill : null]}>
      <LightStatusBar />
      <ContourBackground />
      {top}
      <Column gap={spacing.s12} style={styles.heroContent}>{children}</Column>
    </View>
  );
}

export function Logo({ width }: { width: number }) {
  return <Image source={logo} style={{ width, height: Math.round(width * 0.61) }} contentFit="contain" contentPosition="left center" accessible={false} />;
}

export function IconBadge({ icon, tone = 'onBrand' }: { icon: IconName; tone?: 'onBrand' | 'danger' | 'accent' }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const background = tone === 'onBrand' ? colors.onDarkControl : tone === 'danger' ? colors.dangerSoft : colors.surfaceAccent;
  const color = tone === 'onBrand' ? colors.textOnBrand : tone === 'danger' ? colors.danger : colors.accentText;
  return <View style={[styles.badge, { backgroundColor: background }]}><Icon name={icon} size={32} color={color} strokeWidth={1.6} /></View>;
}

export function FeatureGrid({ items }: { items: readonly { icon: IconName; label: string }[] }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { width } = useWindowDimensions();
  const columns = width >= breakpoints.tablet ? 4 : 3;
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, row * columns + columns));
  return (
    <Card>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.featureRow, rowIndex > 0 ? styles.lineTop : null]}>
          {Array.from({ length: columns }, (_, column) => {
            const item = row[column];
            return (
              <View key={column} style={[styles.feature, column > 0 && item ? styles.lineLeft : null]}>
                {item ? (
                  <>
                    <Icon name={item.icon} size={28} color={colors.accentText} strokeWidth={1.6} fill={colors.iconFill} />
                    <Text variant="caption" weight="medium" align="center" style={styles.featureLabel}>{item.label}</Text>
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );
}

export interface MenuItem { icon: IconName; label: string; onPress: () => void; tone?: 'default' | 'danger'; testID?: string }

export function Menu({ items, opensDown }: { items: readonly MenuItem[]; opensDown?: boolean }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  return (
    <Animated.View style={[styles.menu, opensDown ? styles.fromTop : null, reduced ? null : motion.menuIn]} accessibilityRole="menu">
      {items.map((item, index) => (
        <Press key={item.label} testID={item.testID} feedback="fade" accessibilityRole="menuitem" accessibilityLabel={item.label} onPress={item.onPress} style={[styles.menuItem, index > 0 ? styles.lineTop : null]}>
          <Text weight="medium" tone={item.tone === 'danger' ? 'danger' : 'default'} style={styles.flex}>{item.label}</Text>
          <Icon name={item.icon} size={21} color={item.tone === 'danger' ? colors.danger : colors.text} />
        </Press>
      ))}
    </Animated.View>
  );
}

export function EmptyState({ image, imageHeight = 260, icon, title, text, children }: { image?: number; imageHeight?: number; icon?: { name: IconName; tone: 'danger' | 'accent' }; title: string; text: string; children?: React.ReactNode }) {
  const styles = useThemed(sheet);
  return (
    <Column gap={spacing.s20}>
      {image ? <View style={[styles.emptyImage, { height: imageHeight }]}><Image source={image} style={[styles.emptyPicture, { height: imageHeight }]} contentFit="cover" /></View> : null}
      {icon ? <IconBadge icon={icon.name} tone={icon.tone} /> : null}
      <Column gap={spacing.s6}>
        <Text variant={image ? 'figure' : 'title'}>{title}</Text>
        <Text tone="soft">{text}</Text>
      </Column>
      {children ? <Column gap={spacing.s10}>{children}</Column> : null}
    </Column>
  );
}

// Animacions CSS de Reanimated: van a part perquè StyleSheet només valida estils normals
const motion = {
  menuIn: { animationName: { from: { transform: [{ scale: 0.94 }], opacity: 0 } }, animationDuration: duration.menu, animationTimingFunction: easeOut },
} as any;

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  captionFade: { height: 64 },
  caption: { gap: 3, paddingHorizontal: spacing.s16, paddingBottom: spacing.s16 },
  hero: { backgroundColor: colors.brandDark, borderBottomLeftRadius: radius.hero, borderBottomRightRadius: radius.hero, overflow: 'hidden', justifyContent: 'flex-end' },
  fill: { flexGrow: 1 },
  heroContent: { paddingHorizontal: spacing.s24, paddingBottom: spacing.s28, paddingTop: 56, width: '100%', maxWidth: 600, alignSelf: 'center' },
  badge: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  featureRow: { flexDirection: 'row' },
  feature: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.s8, paddingTop: spacing.s16, paddingHorizontal: spacing.s4, paddingBottom: spacing.s14 },
  featureLabel: { lineHeight: 16 },
  lineTop: { borderTopWidth: 1, borderTopColor: colors.line },
  lineLeft: { borderLeftWidth: 1, borderLeftColor: colors.line },
  menu: { width: 232, borderRadius: radius.card, backgroundColor: colors.surface, boxShadow: shadows.high, overflow: 'hidden', transformOrigin: 'bottom right' },
  fromTop: { transformOrigin: 'top right' },
  menuItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.s12, paddingHorizontal: 18 },
  emptyImage: { borderRadius: radius.sheet, overflow: 'hidden', alignItems: 'center', backgroundColor: themes.light.kind.orri.ground },
  emptyPicture: { width: 300 },
}));
