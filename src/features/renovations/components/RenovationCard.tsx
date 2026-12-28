import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Column, Icon, Photo, Press, Row, Tag, Text, spacing, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location, Renovation } from '../../../models';
import { placeOf } from '../../shared/refugeView';
import { useCover } from '../../shared/useCover';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { formatRange, isOver } from '../renovationView';
import { useRenovationPeople } from '../useRenovationPeople';
import { DateBlock } from './DateBlock';

const Cover = ({ refuge }: { refuge: Location }) => <Photo testID="renovation-cover" source={useCover(refuge)} recyclingKey={refuge.id} style={StyleSheet.absoluteFill} />;

export const RenovationCard = memo(function RenovationCard({ renovation, uid, onPress }: { renovation: Renovation; uid?: string; onPress: (id: string) => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { refuge } = useKnownRefuge(renovation.refuge_id, { summary: true });
  const people = useRenovationPeople()(renovation);
  const role = isOver(renovation) ? null : renovation.creator_uid === uid ? t('reform.organising') : uid && people.includes(uid) ? t('reform.joined') : null;
  const name = refuge?.name ?? '';
  return (
    <Card>
      <Press testID={`renovation-${renovation.id}`} onPress={() => onPress(renovation.id)} accessibilityLabel={[name, formatRange(renovation.ini_date, renovation.fin_date, i18n.language, t), t('reform.people', { count: people.length }), role].filter(Boolean).join(', ')}>
        <View testID="renovation-cover-space" style={styles.cover}>
          {refuge ? <Cover refuge={refuge} /> : null}
          <DateBlock renovation={renovation} onPhoto />
          {role ? <Tag label={role} background={colors.surface} /> : null}
        </View>
        <Column gap={3} style={styles.body}>
          <Text variant="card" numberOfLines={2}>{name}</Text>
          <Text variant="small" tone="soft" numberOfLines={1}>{refuge ? placeOf(refuge) : ''}</Text>
          <Text variant="small" numberOfLines={2} style={styles.what}>{renovation.description}</Text>
          <Row gap={spacing.s6} style={styles.people}>
            <Icon name="users" size={17} color={colors.textSoft} />
            <Text variant="small" tone="soft" style={styles.flex}>{t('reform.people', { count: people.length })}</Text>
          </Row>
        </Column>
      </Press>
    </Card>
  );
});

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  cover: { minHeight: 148, padding: spacing.s12, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.s12, backgroundColor: colors.surfaceAccent },
  body: { paddingTop: spacing.s12, paddingHorizontal: spacing.s16, paddingBottom: spacing.s14 },
  what: { paddingTop: 3 },
  people: { paddingTop: spacing.s6 },
}));
