import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { layout, radius, shadows, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Press, Row, Text, type IconName } from '../primitives';

export function Card({ raised, padded, style, ...rest }: ViewProps & { raised?: boolean; padded?: boolean }) {
  const styles = useThemed(sheet);
  // L'ombra va a fora: `overflow: hidden` a la mateixa vista la tallaria.
  return (
    <View style={[styles.outer, raised ? { boxShadow: shadows.low } : null]}>
      <View {...rest} style={[styles.card, padded ? { padding: spacing.s16 } : null, style]} />
    </View>
  );
}

export function Divider({ inset = spacing.s16 }: { inset?: number }) {
  const styles = useThemed(sheet);
  return <View style={[styles.divider, { marginLeft: inset }]} />;
}

/** Posa una línia entre els fills que hi ha de veritat. */
export function Rows({ children, inset }: { children: React.ReactNode; inset?: number }) {
  const items = React.Children.toArray(children);
  return (
    <>
      {items.map((child, index) => (
        <React.Fragment key={(child as any).key ?? index}>
          {index > 0 ? <Divider inset={inset} /> : null}
          {child}
        </React.Fragment>
      ))}
    </>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  value?: string;
  right?: IconName | null;
  tone?: 'default' | 'danger';
  leading?: React.ReactNode;
  onPress?: () => void;
  selected?: boolean;
  testID?: string;
}

export function ListRow({ title, subtitle, icon, value, right = 'chevronRight', tone = 'default', leading, onPress, selected, testID }: ListRowProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const danger = tone === 'danger';
  const isCheck = right === 'check';
  const content = (
    <>
      {leading ?? (icon ? <Icon name={icon} size={22} color={danger ? colors.danger : colors.accentText} /> : null)}
      <Column flex={1} gap={1}>
        <Text weight="medium" tone={danger ? 'danger' : 'default'}>{title}</Text>
        {subtitle ? <Text variant="small" tone="soft">{subtitle}</Text> : null}
      </Column>
      {value ? <Text tone="soft" numberOfLines={1}>{value}</Text> : null}
      {right ? <Icon name={right} size={isCheck ? 20 : 17} color={isCheck ? colors.accentText : colors.border} strokeWidth={2.2} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row} testID={testID}>{content}</View>;
  return (
    <Press
      testID={testID}
      feedback="fade"
      onPress={onPress}
      accessibilityLabel={[title, value, subtitle].filter(Boolean).join(', ')}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={styles.row}
    >
      {content}
    </Press>
  );
}

/** Grup de files amb títol opcional. */
export function ListGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <Column gap={spacing.s8}>
      {title ? <Text variant="card">{title}</Text> : null}
      <Card><Rows>{children}</Rows></Card>
    </Column>
  );
}

/** Títol de secció amb una acció de text a la dreta. */
export function SectionHeader({ title, action, onAction, variant = 'section' }: { title: string; action?: string; onAction?: () => void; variant?: 'section' | 'card' }) {
  const styles = useThemed(sheet);
  return (
    <Row gap={spacing.s8} style={action ? styles.sectionWithAction : null}>
      <Text variant={variant} style={styles.flex}>{title}</Text>
      {action ? <TextAction label={action} onPress={onAction} /> : null}
    </Row>
  );
}

export function TextAction({ label, onPress, tone = 'accent', large, icon, testID }: { label: string; large?: boolean; onPress?: () => void; tone?: 'accent' | 'danger' | 'onDarkAccent'; icon?: IconName; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const color = tone === 'danger' ? colors.danger : tone === 'onDarkAccent' ? colors.accentOnDark : colors.accentText;
  return (
    <Press testID={testID} feedback="fade" onPress={onPress} accessibilityLabel={label} style={styles.textAction}>
      <Text variant={large ? 'body' : 'small'} weight="semibold" color={color}>{label}</Text>
      {icon ? <Icon name={icon} size={16} color={color} strokeWidth={2.2} /> : null}
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  outer: { borderRadius: radius.card, flexShrink: 0 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, overflow: 'hidden' },
  divider: { height: 1, backgroundColor: colors.line },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s10, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
  flex: { flex: 1 },
  sectionWithAction: { marginVertical: -10 },
  textAction: { minHeight: layout.touch, flexDirection: 'row', alignItems: 'center', gap: 5 },
}));
