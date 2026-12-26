import React from 'react';
import { StyleSheet } from 'react-native';
import { Card, Column, Icon, Row, Text, radius, spacing, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Change } from '../proposalView';

function Side({ label, value, proposed, long }: { label: string; value: string; proposed?: boolean; long?: boolean }) {
  const styles = useThemed(sheet);
  // Un número es llegeix gros; un text llarg, com un paràgraf
  const variant = long ? 'body' : value.length <= 12 ? 'figure' : 'card';
  return (
    <Column gap={spacing.s2} style={[styles.side, long ? null : styles.half, proposed ? styles.proposed : null]}>
      <Text variant="caption" weight={proposed ? 'medium' : 'regular'} tone={proposed ? 'accent' : 'soft'}>{label}</Text>
      <Text variant={variant} accessibilityRole="text" numeric tone={proposed ? 'brand' : 'soft'}>{value}</Text>
    </Column>
  );
}

/** Una dada: com consta ara i com quedaria. */
export function ChangeCard({ change }: { change: Change }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { icon, label, before, after, long } = change;
  const sides = <><Side label={t('propose.now')} value={before} long={long} />{long ? null : <Icon name="chevronRight" size={18} color={colors.border} strokeWidth={2.4} />}<Side proposed label={t('propose.proposed')} value={after} long={long} /></>;
  return (
    <Card padded>
      <Column gap={spacing.s12}>
        <Row gap={spacing.s8}><Icon name={icon} size={20} color={colors.accentText} /><Text variant="card">{label}</Text></Row>
        {long ? <Column gap={spacing.s8}>{sides}</Column> : <Row gap={spacing.s8} align="stretch" style={styles.sides}>{sides}</Row>}
      </Column>
    </Card>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  sides: { alignItems: 'center' },
  side: { paddingVertical: spacing.s12, paddingHorizontal: spacing.s14, borderRadius: radius.field, backgroundColor: colors.background },
  half: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  proposed: { backgroundColor: colors.surfaceAccent },
}));
