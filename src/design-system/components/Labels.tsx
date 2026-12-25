import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { G, Path } from 'react-native-svg';
import { useTranslation } from '../../hooks/useTranslation';
import { fontFamily, radius, spacing, type ConditionLevel, type RefugeKind } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Icon, Row, Text } from '../primitives';

export function Tag({ label, background, color, leading }: { label: string; background?: string; color?: string; leading?: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.tag, { backgroundColor: background ?? colors.surfaceAccent }, leading ? { paddingLeft: spacing.s6 } : null]}>
      {leading}
      <Text variant="caption" weight="semibold" color={color ?? colors.brandText} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function KindTag({ kind }: { kind: RefugeKind }) {
  const colors = useColors();
  const { t } = useTranslation();
  return <Tag label={t(`kinds.${kind}`)} background={colors.kind[kind].ground} color={colors.kind[kind].text} />;
}

export type ProposalStatusTone = 'pending' | 'approved' | 'rejected';
const statusOf = themed((colors) => ({
  pending: { background: colors.warningSoft, color: colors.warning },
  approved: { background: colors.surfaceAccent, color: colors.accentText },
  rejected: { background: colors.dangerSoft, color: colors.danger },
} as const));
export function StatusTag({ status }: { status: ProposalStatusTone }) {
  const skins = useThemed(statusOf);
  const { t } = useTranslation();
  return <Tag label={t(`proposal.status.${status}`)} {...skins[status]} />;
}

const HUT = 'M10.75 2.7a2 2 0 0 1 2.5 0l7.3 5.9c.5.4.75 1 .75 1.55V19a2.3 2.3 0 0 1-2.3 2.3H5A2.3 2.3 0 0 1 2.7 19v-8.85c0-.55.25-1.15.75-1.55z';
const MARKS = [
  'M12 9.2v4.6M12 17.4h.01',
  'M8 14h8',
  'm7.8 13.9 2.9 2.9 5.5-5.7',
  'm12 8.6 1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.75-3.1 1.75.7-3.5L7 12.2l3.5-.4z',
];

/** Estat del refugi: una cabana amb la marca a dins. Es llegeix pel dibuix, pel color i pel nom. */
export const ConditionMark = memo(function ConditionMark({ level, size = 20 }: { level: ConditionLevel; size?: number }) {
  const colors = useColors();
  const star = level === 3;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={HUT} fill={colors.condition[level].solid} />
      <G fill={star ? colors.surface : 'none'} stroke={colors.surface} strokeWidth={star ? 0.8 : 2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d={MARKS[level]} />
      </G>
    </Svg>
  );
});

export function ConditionTag({ level }: { level: ConditionLevel }) {
  const colors = useColors();
  const { t } = useTranslation();
  const tone = colors.condition[level];
  return <Tag label={t(`conditions.${level}`)} background={tone.ground} color={tone.text} leading={<ConditionMark level={level} size={18} />} />;
}

export function ConditionLabel({ level }: { level: ConditionLevel | null }) {
  const { t } = useTranslation();
  if (level === null) return <Text variant="small" tone="soft">{t('conditions.unrated')}</Text>;
  return (
    <Row gap={5}>
      <ConditionMark level={level} size={18} />
      <Text variant="small" tone="soft">{t(`conditions.${level}`)}</Text>
    </Row>
  );
}

export function Altitude({ text }: { text: string }) {
  const colors = useColors();
  return (
    <Row gap={4}>
      <Icon name="mountain" size={17} color={colors.textSoft} />
      <Text variant="small" tone="soft" numeric>{text}</Text>
    </Row>
  );
}

export function Places({ count }: { count: number }) {
  const colors = useColors();
  return (
    <Row gap={5}>
      <Icon name="bed" size={17} color={colors.textSoft} />
      <Text variant="small" tone="soft" numeric>{count}</Text>
    </Row>
  );
}

const hash = (value: string) => [...value].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);

export function initialsOf(name?: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}

/** Foto de perfil o inicials sobre un verd que depèn del nom. */
export const Avatar = memo(function Avatar({ name, uri, cacheKey, size = 40 }: { name?: string | null; uri?: string | null; cacheKey?: string; size?: number }) {
  const colors = useColors();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri, cacheKey }} style={shape} contentFit="cover" cachePolicy="disk" />;
  return (
    <View style={[styles.avatar, shape, { backgroundColor: colors.avatar[hash(name ?? '') % colors.avatar.length] }]}>
      <Text allowFontScaling={false} color={colors.brandText} style={{ fontFamily: fontFamily.bold, fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.5) }}>
        {initialsOf(name)}
      </Text>
    </View>
  );
});

/** Cares solapades, cada una amb una vora del color del fons perquè no es confonguin. `more` afegeix una rodona amb «+N». */
export function AvatarStack({ children, more = 0, size = 40 }: { children: React.ReactElement[]; more?: number; size?: number }) {
  const colors = useColors();
  const ring = { padding: RING, borderRadius: size / 2 + RING, backgroundColor: colors.surface };
  const place = (index: number) => [ring, index ? { marginLeft: -size * 0.3 - RING } : { marginLeft: -RING }];
  return (
    <View style={styles.stack}>
      {children.map((face, index) => <View key={face.key ?? index} style={place(index)}>{face}</View>)}
      {more > 0 ? (
        <View style={place(children.length)}>
          <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceAccent }]}>
            <Text allowFontScaling={false} variant="small" weight="bold" tone="brand" numeric>{`+${more}`}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const RING = 3;
const styles = StyleSheet.create({
  stack: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  tag: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.s10, borderRadius: radius.pill, alignSelf: 'flex-start', flexShrink: 0 },
  avatar: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
