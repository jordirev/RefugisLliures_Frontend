import React, { memo } from 'react';
import { StyleSheet } from 'react-native';
import { Card, Column, Icon, Press, Row, Tag, Text, spacing, useColors } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { placeOf } from '../../shared/refugeView';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { formatRange, isOver } from '../renovationView';
import { useRenovationPeople } from '../useRenovationPeople';
import { DateBlock } from './DateBlock';

export const RenovationCard = memo(function RenovationCard({ renovation, uid, onPress }: { renovation: Renovation; uid?: string; onPress: (id: string) => void }) {
  const colors = useColors();
  const { t, i18n } = useTranslation();
  const { refuge } = useKnownRefuge(renovation.refuge_id, { summary: true });
  const people = useRenovationPeople()(renovation);
  const role = isOver(renovation) ? null : renovation.creator_uid === uid ? t('reform.organising') : uid && people.includes(uid) ? t('reform.joined') : null;
  const name = refuge?.name ?? '';
  return (
    <Card>
      <Press testID={`renovation-${renovation.id}`} onPress={() => onPress(renovation.id)} accessibilityLabel={[name, formatRange(renovation.ini_date, renovation.fin_date, i18n.language, t), t('reform.people', { count: people.length }), role].filter(Boolean).join(', ')} style={styles.card}>
        <DateBlock renovation={renovation} />
        <Column flex={1} gap={3}>
          <Text variant="card" numberOfLines={2}>{name}</Text>
          <Text variant="small" tone="soft" numberOfLines={1}>{refuge ? placeOf(refuge) : ''}</Text>
          <Text variant="small" numberOfLines={2} style={styles.what}>{renovation.description}</Text>
          <Row gap={spacing.s6} style={styles.people}>
            <Icon name="users" size={17} color={colors.textSoft} />
            <Text variant="small" tone="soft" style={styles.flex}>{t('reform.people', { count: people.length })}</Text>
            {role ? <Tag label={role} /> : null}
          </Row>
        </Column>
      </Press>
    </Card>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flexDirection: 'row', gap: spacing.s14, paddingTop: spacing.s12, paddingRight: spacing.s16, paddingBottom: spacing.s14, paddingLeft: spacing.s12 },
  what: { paddingTop: 3 },
  people: { paddingTop: spacing.s6 },
});
